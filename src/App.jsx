import { useState, useEffect, useMemo } from 'react';
import { Plus, WalletCards, Coffee, Gamepad2, Palmtree, Banknote, Package, ChevronLeft, ChevronRight, Trash2, Clock, CheckCircle2, TrendingUp, TrendingDown, LayoutDashboard, FileDown, Settings } from 'lucide-react';
import { useTranslation } from './i18n';
import { exportPDF } from './pdfExport';
import './index.css';

const CURRENCIES = {
  CZK: { symbol: 'Kč' },
  UAH: { symbol: '₴' },
  USD: { symbol: '$' },
  EUR: { symbol: '€' }
};

function App() {
  const [activeTab, setActiveTab] = useState('analytics');
  const [lang, setLang] = useState(() => localStorage.getItem('timeTrackerLang') || 'uk');
  
  const [records, setRecords] = useState(() => {
    const saved = localStorage.getItem('timeTrackerRecords');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [currency, setCurrency] = useState('CZK');
  const [rates, setRates] = useState({ CZK: 1, UAH: 1.7, USD: 0.043, EUR: 0.04 });
  const [currentDate, setCurrentDate] = useState(new Date());
  const [telegramToken, setTelegramToken] = useState(() => localStorage.getItem('timeTrackerBotToken') || '');

  useEffect(() => {
    localStorage.setItem('timeTrackerBotToken', telegramToken);
  }, [telegramToken]);

  useEffect(() => {
    if (!telegramToken) return;
    let offset = 0;
    let isPolling = true;
    
    const poll = async () => {
      if (!isPolling) return;
      try {
        const res = await fetch(`https://api.telegram.org/bot${telegramToken}/getUpdates?offset=${offset}&timeout=30`);
        const data = await res.json();
        if (data.ok && data.result.length > 0) {
          for (let update of data.result) {
            offset = update.update_id + 1;
            
            const chatId = update.message?.chat?.id || update.callback_query?.message?.chat?.id;
            const text = update.message?.text;
            const cbData = update.callback_query?.data;
            
            if (text === '/start') {
              await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: chatId,
                  text: 'Оберіть мову / Choose language:',
                  reply_markup: {
                    inline_keyboard: [
                      [{ text: 'Українська', callback_data: 'lang_uk' }, { text: 'Čeština', callback_data: 'lang_cs' }],
                      [{ text: 'English', callback_data: 'lang_en' }, { text: 'Русский', callback_data: 'lang_ru' }]
                    ]
                  }
                })
              });
            } else if (cbData && cbData.startsWith('lang_')) {
              const selectedLang = cbData.split('_')[1];
              await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: chatId,
                  text: 'Мову обрано! / Language selected!',
                  reply_markup: {
                    inline_keyboard: [[{ text: 'Отримати звіт 📄', callback_data: `report_${selectedLang}` }]]
                  }
                })
              });
            } else if (cbData && cbData.startsWith('report_')) {
              const selectedLang = cbData.split('_')[1];
              
              // We need to filter for current month based on what is in state
              const monthString = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' });
              const currentYearMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
              const currentMonthRecords = records.filter(r => r.date.startsWith(currentYearMonth)).sort((a, b) => new Date(b.date) - new Date(a.date));
              
              const pdfBlob = exportPDF(currentMonthRecords, monthString, currency, rates, selectedLang, true);
              
              const formData = new FormData();
              formData.append('chat_id', chatId);
              formData.append('document', pdfBlob, `Report_${monthString}.pdf`);
              
              await fetch(`https://api.telegram.org/bot${telegramToken}/sendDocument`, {
                method: 'POST',
                body: formData
              });
            }
          }
        }
      } catch (err) {
        if (isPolling) {
          setTimeout(poll, 3000); // Retry after error
          return;
        }
      }
      
      if (isPolling) {
        poll(); // Immediate next long-poll request
      }
    };
    
    poll();
    return () => { isPolling = false; };
  }, [telegramToken, records, currency, rates]);


  useEffect(() => {
    localStorage.setItem('timeTrackerRecords', JSON.stringify(records));
  }, [records]);

  useEffect(() => {
    localStorage.setItem('timeTrackerLang', lang);
  }, [lang]);

  useEffect(() => {
    fetch('https://api.exchangerate-api.com/v4/latest/CZK')
      .then(res => res.json())
      .then(data => {
        if(data && data.rates) setRates(data.rates);
      })
      .catch(err => console.log('Failed to fetch rates', err));
  }, []);

  const addRecord = (record) => {
    setRecords(prev => [...prev, { ...record, id: Date.now().toString() }]);
  };

  const deleteRecord = (id) => {
    setRecords(prev => prev.filter(r => r.id !== id));
  };

  const formatMoney = (amountInCZK) => {
    const rate = rates[currency] || 1;
    const converted = amountInCZK * rate;
    return new Intl.NumberFormat(lang === 'uk' || lang === 'ru' ? 'uk-UA' : 'cs-CZ', { 
      style: 'currency', 
      currency: currency, 
      maximumFractionDigits: 0 
    }).format(converted);
  };

  const t = useTranslation(lang);

  return (
    <div className="app-container">
      

      <div className="content-area">
        {activeTab === 'analytics' && (
          <AnalyticsView 
            t={t}
            records={records} 
            currency={currency} 
            setCurrency={setCurrency} 
            currentDate={currentDate} 
            setCurrentDate={setCurrentDate}
            formatMoney={formatMoney}
            deleteRecord={deleteRecord}
            lang={lang}
            rates={rates}
          />
        )}
        {activeTab === 'addWork' && (
          <AddWorkView t={t} addRecord={addRecord} />
        )}
        {activeTab === 'addExpense' && (
          <AddExpenseView t={t} addRecord={addRecord} />
        )}
        {activeTab === 'settings' && (
          <SettingsView 
            t={t}
            lang={lang}
            setLang={setLang}
            currency={currency}
            setCurrency={setCurrency}
            telegramToken={telegramToken}
            setTelegramToken={setTelegramToken}
          />
        )}
      </div>

      <nav className="floating-dock">
        <button className={activeTab === 'analytics' ? 'active' : ''} onClick={() => setActiveTab('analytics')}>
          <LayoutDashboard size={24} strokeWidth={2.5} />
          <span>{t('analytics')}</span>
        </button>
        <button className="main-action" onClick={() => setActiveTab('addWork')}>
          <div className="add-btn-inner">
            <Plus size={32} strokeWidth={3} />
          </div>
        </button>
        <button className={activeTab === 'addExpense' ? 'active' : ''} onClick={() => setActiveTab('addExpense')}>
          <WalletCards size={24} strokeWidth={2.5} />
          <span>{t('expenses')}</span>
        </button>
        <button className={activeTab === 'settings' ? 'active' : ''} onClick={() => setActiveTab('settings')}>
          <Settings size={24} strokeWidth={2.5} />
          <span>{t('settings')}</span>
        </button>
      </nav>
    </div>
  );
}

function AnalyticsView({ t, records, currency, setCurrency, currentDate, setCurrentDate, formatMoney, deleteRecord, lang, rates }) {
  const [hoursFilter, setHoursFilter] = useState('ALL');

  const currentYearMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
  
  const currentMonthRecords = useMemo(() => {
    return records.filter(r => r.date.startsWith(currentYearMonth)).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [records, currentYearMonth]);

  const uniqueRates = useMemo(() => {
    const rates = new Set();
    currentMonthRecords.forEach(r => {
      if (r.type === 'work' && r.details?.rate) rates.add(r.details.rate);
    });
    return Array.from(rates).sort((a, b) => a - b);
  }, [currentMonthRecords]);

  const { gross, totalHours, filteredHours, advanceAmount, expenseAmount, inPocket, net } = useMemo(() => {
    let _gross = 0, _hours = 0, _filteredHours = 0, _advance = 0, _expense = 0;
    
    currentMonthRecords.forEach(r => {
      if (r.type === 'work') {
        _gross += r.amount;
        if (r.details?.hours) {
          _hours += r.details.hours;
          if (hoursFilter === 'ALL' || r.details.rate === Number(hoursFilter)) {
            _filteredHours += r.details.hours;
          }
        }
      }
      const isAdvance = r.type === 'advance' || (r.type === 'expense' && r.details?.category === 'Аванс');
      const isExpense = r.type === 'expense' && !isAdvance;
      
      if (isAdvance) _advance += r.amount;
      if (isExpense) _expense += r.amount;
    });
    
    return { gross: _gross, totalHours: _hours, filteredHours: _filteredHours, advanceAmount: _advance, expenseAmount: _expense, inPocket: _advance - _expense, net: _gross - _advance };
  }, [currentMonthRecords, hoursFilter]);

  const formatMonth = (date) => {
    return date.toLocaleString(lang === 'uk' || lang === 'ru' ? 'uk-UA' : (lang === 'cs' ? 'cs-CZ' : 'en-US'), { month: 'long', year: 'numeric' }).replace(/ р\./, '');
  };

  return (
    <div className="fade-in">
      <header className="dashboard-header">
        <div className="header-title">
          <h1>{t('dashboard')}</h1>
          <p>{t('financial_picture')}</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginRight: '60px' }}>
          <select className="sleek-select" value={currency} onChange={e => setCurrency(e.target.value)}>
            {Object.keys(CURRENCIES).map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button 
            className="sleek-select" 
            style={{ padding: '0.4rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => exportPDF(currentMonthRecords, formatMonth(currentDate), currency, rates, lang)}
            title="Export PDF"
          >
            <FileDown size={20} />
          </button>
        </div>
      </header>

      <div className="month-controller">
        <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}><ChevronLeft /></button>
        <h2>{formatMonth(currentDate)}</h2>
        <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}><ChevronRight /></button>
      </div>

      <div className="bento-grid">
        <div className="bento-card hero-card">
          <div className="bento-icon"><WalletCards size={20} /></div>
          <h3>{t('in_pocket')}</h3>
          <div className={`${inPocket >= 0 ? 'value-positive' : 'value-negative'} huge-value`}>
            {inPocket >= 0 ? '+' : ''}{formatMoney(inPocket)}
          </div>
          <div className="card-subtitle">{t('advances_minus_expenses')}</div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><Clock size={20} /></div>
          <div className="bento-header-row">
            <h3>{t('hours')}</h3>
            <select value={hoursFilter} onChange={e => setHoursFilter(e.target.value)} className="micro-select">
              <option value="ALL">{t('all')}</option>
              {uniqueRates.map(rate => (<option key={rate} value={rate}>{rate}</option>))}
            </select>
          </div>
          <div className="value-neutral">{filteredHours.toFixed(1)} <span className="unit">{t('h')}</span></div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><TrendingUp size={20} /></div>
          <h3>{t('earned')}</h3>
          <div className="value-neutral">{formatMoney(gross)}</div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><Banknote size={20} /></div>
          <h3>{t('advances')}</h3>
          <div className="value-positive">+{formatMoney(advanceAmount)}</div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><TrendingDown size={20} /></div>
          <h3>{t('expenses')}</h3>
          <div className="value-negative">-{formatMoney(expenseAmount)}</div>
        </div>

        <div className="bento-card hero-card" style={{ padding: '1.5rem', gridRow: 'auto' }}>
          <div className="bento-icon" style={{ margin: '0 auto 0.5rem', width: '38px', height: '38px' }}><CheckCircle2 size={20} /></div>
          <h3>{t('to_pay')}</h3>
          <div className="value-positive huge-value" style={{ fontSize: '2.2rem' }}>{formatMoney(net)}</div>
        </div>
      </div>

      <h3 className="section-title">{t('history')}</h3>
      {currentMonthRecords.length === 0 ? (
        <div className="empty-state">
          <Package size={48} strokeWidth={1} />
          <p>{t('no_records')}</p>
        </div>
      ) : (
        <div className="history-list">
          {currentMonthRecords.map(record => {
            const isWork = record.type === 'work';
            const isAdvance = record.type === 'advance' || (record.type === 'expense' && record.details?.category === 'Аванс');
            
            let catName = record.details?.category || t('expense');
            if (isWork) catName = t('shift');
            else if (isAdvance) catName = t('advance');
            else {
              if (catName === 'Їжа') catName = t('food');
              if (catName === 'Розваги') catName = t('entertainment');
              if (catName === 'Відпочинок') catName = t('rest');
              if (catName === 'Інше') catName = t('other');
            }

            return (
            <div key={record.id} className="history-item">
              <div className="history-info">
                <div className="history-icon">
                  {isWork ? <Clock size={18} /> : isAdvance ? <Banknote size={18} /> : <WalletCards size={18} />}
                </div>
                <div>
                  <h4>{catName}</h4>
                  <p>
                    {new Date(record.date).toLocaleDateString(lang === 'uk' || lang === 'ru' ? 'uk-UA' : 'en-GB', {day: 'numeric', month: 'short'})} 
                    {isWork && ` • ${record.details.hours.toFixed(1)} ${t('h')}`}
                    {record.type === 'expense' && record.details?.comment && ` • ${record.details.comment}`}
                  </p>
                </div>
              </div>
              <div className="history-actions">
                <div className={isWork || isAdvance ? 'value-positive' : 'value-negative'}>
                  {isWork || isAdvance ? '+' : '-'}{formatMoney(record.amount)}
                </div>
                <button className="delete-btn" onClick={() => deleteRecord(record.id)}><Trash2 size={16} /></button>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AddWorkView({ t, addRecord }) {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60000;
  const localISOTime = (new Date(today - offset)).toISOString().split('T')[0];

  const [date, setDate] = useState(localISOTime);
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('18:00');
  const [lunch, setLunch] = useState('60');
  const [rate, setRate] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!rate) return alert(t('enter_rate'));
    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);
    let totalMinutes = (endH * 60 + endM) - (startH * 60 + startM);
    if (totalMinutes < 0) totalMinutes += 24 * 60;
    const workMinutes = Math.max(0, totalMinutes - Number(lunch));
    const workHours = workMinutes / 60;
    addRecord({ 
      type: 'work', 
      date, 
      amount: workHours * Number(rate), 
      details: { 
        hours: workHours, 
        rate: Number(rate),
        start: start,
        end: end,
        lunch: Number(lunch)
      } 
    });
    alert(t('hours_saved'));
  };

  return (
    <div className="fade-in">
      <header className="dashboard-header" style={{ paddingRight: '60px' }}>
        <div className="header-title">
          <h1>{t('add_shift')}</h1>
          <p>{t('log_time')}</p>
        </div>
      </header>
      
      <form className="modern-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label>{t('date')}</label>
          <input type="date" required value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <div className="input-row">
          <div className="form-group">
            <label>{t('start')}</label>
            <input type="time" required value={start} onChange={e => setStart(e.target.value)} />
          </div>
          <div className="form-group">
            <label>{t('end')}</label>
            <input type="time" required value={end} onChange={e => setEnd(e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label>{t('lunch')}</label>
          <input type="number" required min="0" value={lunch} onChange={e => setLunch(e.target.value)} />
        </div>
        <div className="form-group">
          <label>{t('rate')}</label>
          <input type="number" required min="1" step="0.01" value={rate} onChange={e => setRate(e.target.value)} placeholder="150" />
        </div>
        <button type="submit" className="btn-primary">
          <CheckCircle2 size={20} /> {t('save_shift')}
        </button>
      </form>
    </div>
  );
}

function AddExpenseView({ t, addRecord }) {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60000;
  const localISOTime = (new Date(today - offset)).toISOString().split('T')[0];

  const [date, setDate] = useState(localISOTime);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(''); 
  const [comment, setComment] = useState('');

  const categories = [
    { id: 'Їжа', name: t('food'), icon: <Coffee size={18} /> },
    { id: 'Розваги', name: t('entertainment'), icon: <Gamepad2 size={18} /> },
    { id: 'Відпочинок', name: t('rest'), icon: <Palmtree size={18} /> },
    { id: 'Аванс', name: t('advance'), icon: <Banknote size={18} /> },
    { id: 'Інше', name: t('other'), icon: <Package size={18} /> }
  ];

  const handleCategorySelect = (catId) => {
    if (!amount) return alert(t('specify_amount_first'));
    setCategory(catId);
    if (catId !== 'Інше') submitExpense(catId, '');
  };

  const submitExpense = (selectedCatId, note) => {
    addRecord({
      type: selectedCatId === 'Аванс' ? 'advance' : 'expense',
      date,
      amount: Number(amount),
      details: { category: selectedCatId, comment: note }
    });
    alert(`${categories.find(c => c.id === selectedCatId)?.name} ${t('added_success')}`);
    setAmount(''); setCategory(''); setComment('');
  };

  return (
    <div className="fade-in">
      <header className="dashboard-header" style={{ paddingRight: '60px' }}>
        <div className="header-title">
          <h1>{t('expenses')}</h1>
          <p>{t('track_cash')}</p>
        </div>
      </header>
      
      <div className="modern-form">
        <div className="form-group">
          <label>{t('date')}</label>
          <input type="date" required value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <div className="form-group">
          <label>{t('amount')}</label>
          <div className="amount-input-wrapper">
            <input type="number" required min="1" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" />
          </div>
        </div>

        <label className="category-label">{t('category')}</label>
        <div className="category-grid">
          {categories.map(cat => (
            <button 
              key={cat.id} 
              className={`category-btn ${category === cat.id ? 'active' : ''}`} 
              onClick={() => handleCategorySelect(cat.id)}
            >
              {cat.icon} {cat.name}
            </button>
          ))}
        </div>

        {category === 'Інше' && (
          <div className="other-comment-box fade-in">
            <div className="form-group">
              <label>{t('comment')}</label>
              <input type="text" value={comment} onChange={e => setComment(e.target.value)} placeholder={t('what_spent')} />
            </div>
            <button onClick={() => { if(!amount) alert(t('enter_amount')); else submitExpense('Інше', comment); }} className="btn-primary">
              <CheckCircle2 size={20} /> {t('add_expense')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}


function SettingsView({ t, lang, setLang, currency, setCurrency, telegramToken, setTelegramToken }) {
  // Use useState to avoid import conflicts, but since it's in the same file, useState is already imported at the top.
  const [tokenInput, setTokenInput] = useState(telegramToken || '');

  return (
    <div className="fade-in">
      <header className="dashboard-header">
        <div className="header-title">
          <h1>{t('settings')}</h1>
        </div>
      </header>
      
      <div className="modern-form">
        <div className="form-group">
          <label>{t('language')}</label>
          <select className="sleek-select" style={{width: '100%', padding: '1rem'}} value={lang} onChange={e => setLang(e.target.value)}>
            <option value="uk">Українська</option>
            <option value="cs">Čeština</option>
            <option value="en">English</option>
            <option value="ru">Русский</option>
          </select>
        </div>
        
        <div className="form-group">
          <label>{t('currency')}</label>
          <select className="sleek-select" style={{width: '100%', padding: '1rem'}} value={currency} onChange={e => setCurrency(e.target.value)}>
            <option value="CZK">CZK</option>
            <option value="UAH">UAH</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
        </div>

        <div className="form-group" style={{marginTop: '2rem'}}>
          <label>{t('telegram_bot')}</label>
          <input 
            type="text" 
            placeholder={t('bot_token')} 
            value={tokenInput} 
            onChange={e => setTokenInput(e.target.value)} 
            disabled={!!telegramToken}
          />
          <p style={{fontSize: '0.8rem', opacity: 0.7, marginTop: '0.5rem'}}>Надішліть /start вашому боту, щоб отримати меню.</p>
          
          <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
            {!telegramToken ? (
              <button 
                className="btn-primary" 
                style={{flex: 1}} 
                onClick={() => setTelegramToken(tokenInput)}
                disabled={!tokenInput}
              >
                Прив'язати
              </button>
            ) : (
              <button 
                className="btn-danger" 
                style={{flex: 1, backgroundColor: 'var(--expense-color)', color: 'white', border: 'none', padding: '0.8rem', borderRadius: '1rem', fontWeight: 'bold'}} 
                onClick={() => { setTelegramToken(''); setTokenInput(''); }}
              >
                Відв'язати
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
