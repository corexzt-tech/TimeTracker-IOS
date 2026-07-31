import express from 'express';
import cors from 'cors';
import sqlite3 from 'sqlite3';
import TelegramBot from 'node-telegram-bot-api';
import { exportPDF } from './pdfExport.js';

const db = new sqlite3.Database('./data.sqlite');
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    clientId TEXT PRIMARY KEY,
    lang TEXT,
    currency TEXT,
    botToken TEXT,
    records TEXT,
    rates TEXT
  )`);
});

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

const activeBots = {}; // clientId -> TelegramBot instance

function getBotInstance(clientId, token, userData) {
  if (activeBots[clientId]) {
    // If token changed, stop old bot
    if (activeBots[clientId].token !== token) {
      activeBots[clientId].bot.stopPolling();
      delete activeBots[clientId];
    } else {
      activeBots[clientId].userData = userData; // Update latest data
      return;
    }
  }

  if (!token) return;

  const bot = new TelegramBot(token, { polling: true });
  activeBots[clientId] = { bot, token, userData };

  bot.onText(/\/start/, (msg) => {
    const opts = {
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Українська', callback_data: 'lang_uk' }, { text: 'Čeština', callback_data: 'lang_cs' }],
          [{ text: 'English', callback_data: 'lang_en' }, { text: 'Русский', callback_data: 'lang_ru' }]
        ]
      }
    };
    bot.sendMessage(msg.chat.id, 'Оберіть мову / Choose language:', opts);
  });

  bot.on('callback_query', async (query) => {
    const data = query.data;
    const chatId = query.message.chat.id;

    if (data.startsWith('lang_')) {
      const selectedLang = data.split('_')[1];
      const opts = {
        reply_markup: {
          inline_keyboard: [[{ text: 'Отримати звіт 📄', callback_data: `report_${selectedLang}` }]]
        }
      };
      bot.sendMessage(chatId, 'Мову обрано! / Language selected!', opts);
    } else if (data.startsWith('report_')) {
      const selectedLang = data.split('_')[1];
      const user = activeBots[clientId].userData;
      
      const monthString = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
      const currentYearMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      
      const records = JSON.parse(user.records || '[]');
      const currentMonthRecords = records.filter(r => r.date.startsWith(currentYearMonth)).sort((a, b) => new Date(b.date) - new Date(a.date));
      const rates = JSON.parse(user.rates || '{}');

      // Generate PDF as Buffer
      try {
          const arrayBuffer = exportPDF(currentMonthRecords, monthString, user.currency, rates, selectedLang, true);
          const buffer = Buffer.from(arrayBuffer);

          bot.sendDocument(chatId, buffer, { }, {
            filename: `Report_${monthString}.pdf`,
            contentType: 'application/pdf'
          });
      } catch (err) {
          console.error("Error generating PDF:", err);
          bot.sendMessage(chatId, 'Сталася помилка при генерації звіту.');
      }
    }
  });
  
  bot.on('polling_error', (error) => {
    console.error(`Polling error for client ${clientId}:`, error.message);
  });
}

// Load existing bots on startup
db.all('SELECT * FROM users', (err, rows) => {
  if (err) return;
  rows.forEach(row => {
    if (row.botToken) {
      getBotInstance(row.clientId, row.botToken, row);
    }
  });
});

app.post('/api/sync', (req, res) => {
  const { clientId, lang, currency, botToken, records, rates } = req.body;
  if (!clientId) return res.status(400).json({ error: 'Missing clientId' });

  const recsStr = JSON.stringify(records || []);
  const ratesStr = JSON.stringify(rates || {});

  db.run(`
    INSERT INTO users (clientId, lang, currency, botToken, records, rates)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(clientId) DO UPDATE SET
      lang = excluded.lang,
      currency = excluded.currency,
      botToken = excluded.botToken,
      records = excluded.records,
      rates = excluded.rates
  `, [clientId, lang, currency, botToken, recsStr, ratesStr], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    
    // Update or start bot instance
    const userData = { clientId, lang, currency, botToken, records: recsStr, rates: ratesStr };
    getBotInstance(clientId, botToken, userData);
    
    // If botToken was removed, stop the bot
    if (!botToken && activeBots[clientId]) {
      activeBots[clientId].bot.stopPolling();
      delete activeBots[clientId];
    }
    
    res.json({ success: true });
  });
});

app.listen(3000, () => {
  console.log('Backend listening on port 3000');
});
