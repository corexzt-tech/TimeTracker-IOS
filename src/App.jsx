import { useState, useEffect, useMemo } from 'react';
import './index.css';

const CURRENCIES = {
  CZK: { symbol: 'Kč', name: 'Чеська крона' },
  UAH: { symbol: '₴', name: 'Гривня' },
  USD: { symbol: '$', name: 'Долар' },
  EUR: { symbol: '€', name: 'Євро' }
};

function App() {
  const [activeTab, setActiveTab] = useState('addWork');
  
  // Data State
  const [records, setRecords] = useState(() => {
    const saved = localStorage.getItem('timeTrackerRecords');
    return saved ? JSON.parse(saved) : [];
  });
  
  // Settings & Context
  const [currency, setCurrency] = useState('CZK');
  const [rates, setRates] = useState({ CZK: 1, UAH: 1.7, USD: 0.043, EUR: 0.04 }); // Fallback rates
  const [currentDate, setCurrentDate] = useState(new Date());

  // Persist records
  useEffect(() => {
    localStorage.setItem('timeTrackerRecords', JSON.stringify(records));
  }, [records]);

  // Fetch exchange rates
  useEffect(() => {
    fetch('https://api.exchangerate-api.com/v4/latest/CZK')
      .then(res => res.json())
      .then(data => {
        if(data && data.rates) {
          setRates(data.rates);
        }
      })
      .catch(err => console.log('Failed to fetch rates, using fallback.', err));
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
    return new Intl.NumberFormat('uk-UA', { 
      style: 'currency', 
      currency: currency, 
      maximumFractionDigits: 0 
    }).format(converted);
  };

  return (
    <div className="app-container">
      <div className="content-area">
        {activeTab === 'analytics' && (
          <AnalyticsView 
            records={records} 
            currency={currency} 
            setCurrency={setCurrency} 
            currentDate={currentDate} 
            setCurrentDate={setCurrentDate}
            formatMoney={formatMoney}
            deleteRecord={deleteRecord}
          />
        )}
        {activeTab === 'addWork' && (
          <AddWorkView addRecord={addRecord} />
        )}
        {activeTab === 'addExpense' && (
          <AddExpenseView addRecord={addRecord} />
        )}
      </div>

      <nav className="bottom-nav">
        <button className={`nav-item ${activeTab === 'analytics' ? 'active' : ''}`} onClick={() => setActiveTab('analytics')}>
          <div className="nav-icon">📊</div>
          <div className="nav-text">Аналітика</div>
        </button>
        <button className={`nav-item ${activeTab === 'addWork' ? 'active' : ''}`} onClick={() => setActiveTab('addWork')}>
          <div className="nav-icon main-add">+</div>
          <div className="nav-text">Головна</div>
        </button>
        <button className={`nav-item ${activeTab === 'addExpense' ? 'active' : ''}`} onClick={() => setActiveTab('addExpense')}>
          <div className="nav-icon">💸</div>
          <div className="nav-text">Витрати</div>
        </button>
      </nav>
    </div>
  );
}

function AnalyticsView({ records, currency, setCurrency, currentDate, setCurrentDate, formatMoney, deleteRecord }) {
  const [hoursFilter, setHoursFilter] = useState('ALL');

  const currentYearMonth = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
  
  const currentMonthRecords = useMemo(() => {
    return records.filter(r => r.date.startsWith(currentYearMonth)).sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [records, currentYearMonth]);

  const uniqueRates = useMemo(() => {
    const rates = new Set();
    currentMonthRecords.forEach(r => {
      if (r.type === 'work' && r.details?.rate) {
        rates.add(r.details.rate);
      }
    });
    return Array.from(rates).sort((a, b) => a - b);
  }, [currentMonthRecords]);

  const { gross, totalHours, filteredHours, advanceAmount, expenseAmount, inPocket, net } = useMemo(() => {
    let _gross = 0;
    let _hours = 0;
    let _filteredHours = 0;
    let _advance = 0;
    let _expense = 0;
    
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
    
    const _inPocket = _advance - _expense;
    const _net = _gross - _advance;
    return { gross: _gross, totalHours: _hours, filteredHours: _filteredHours, advanceAmount: _advance, expenseAmount: _expense, inPocket: _inPocket, net: _net };
  }, [currentMonthRecords, hoursFilter]);

  const formatMonth = (date) => {
    return date.toLocaleString('uk-UA', { month: 'long', year: 'numeric' }).replace(/ р\./, '');
  };

  return (
    <div>
      <div className="top-bar">
        <div className="currency-selector">
          <select value={currency} onChange={e => setCurrency(e.target.value)}>
            {Object.keys(CURRENCIES).map(c => (
              <option key={c} value={c}>{c} - {CURRENCIES[c].name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="month-selector">
        <button className="icon-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}>←</button>
        <h2>{formatMonth(currentDate)}</h2>
        <button className="icon-btn" onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}>→</button>
      </div>

      <div className="summary-card hours">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
          <div className="card-title" style={{ marginBottom: 0 }}>Відпрацьовано годин</div>
          <select 
            value={hoursFilter} 
            onChange={e => setHoursFilter(e.target.value)}
            style={{ 
              background: 'rgba(255,255,255,0.1)', 
              color: 'white', 
              border: '1px solid rgba(255,255,255,0.2)', 
              borderRadius: '4px', 
              fontSize: '0.75rem', 
              padding: '2px 5px',
              outline: 'none',
              backdropFilter: 'blur(10px)'
            }}
          >
            <option value="ALL">Всі (Загальні)</option>
            {uniqueRates.map(rate => (
              <option key={rate} value={rate}>По {rate}</option>
            ))}
          </select>
        </div>
        <div className="card-value amount-neutral">{filteredHours.toFixed(1)} год</div>
      </div>

      <div className="summary-card gross">
        <div className="card-title">Зароблено не чистими</div>
        <div className="card-value amount-positive">{formatMoney(gross)}</div>
      </div>

      <div className="summary-card advances">
        <div className="card-title">Отримано авансів</div>
        <div className="card-value amount-neutral">{formatMoney(advanceAmount)}</div>
      </div>

      <div className="summary-card expenses">
        <div className="card-title">Витрати</div>
        <div className="card-value amount-negative">-{formatMoney(expenseAmount)}</div>
      </div>

      <div className="summary-card in-pocket">
        <div className="card-title">У кишені</div>
        <div className={`card-value ${inPocket >= 0 ? 'amount-positive' : 'amount-negative'}`}>
          {inPocket >= 0 ? '+' : ''}{formatMoney(inPocket)}
        </div>
      </div>

      <div className="summary-card net-pay">
        <div className="card-title">Залишок до виплати (Чистими)</div>
        <div className="card-value amount-positive">{formatMoney(net)}</div>
      </div>

      <h3 style={{marginTop: '2rem'}}>Історія заробітку та витрат</h3>
      {currentMonthRecords.length === 0 ? (
        <p style={{color: 'var(--text-secondary)', textAlign: 'center', marginTop: '2rem'}}>Немає записів за цей місяць.</p>
      ) : (
        <div className="history-list">
          {currentMonthRecords.map(record => (
            <div key={record.id} className="history-item">
              <div className="item-details">
                <h4>
                  {record.type === 'work' ? 'Відпрацьовано' : 
                   (record.type === 'advance' || (record.type === 'expense' && record.details?.category === 'Аванс')) ? 'Аванс' : 
                   record.details?.category || 'Витрата'}
                </h4>
                <p>
                  {new Date(record.date).toLocaleDateString('uk-UA')} 
                  {record.type === 'work' && ` • ${record.details.hours.toFixed(1)} год`}
                  {record.type === 'expense' && record.details?.comment && ` • ${record.details.comment}`}
                </p>
              </div>
              <div style={{display: 'flex', flexDirection: 'column', alignItems: 'flex-end'}}>
                <div className={`item-amount ${record.type === 'work' ? 'amount-positive' : 'amount-negative'}`}>
                  {record.type === 'work' ? '+' : '-'}{formatMoney(record.amount)}
                </div>
                <button className="delete-btn" onClick={() => deleteRecord(record.id)}>Видалити</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AddWorkView({ addRecord }) {
  // Local timezone offset handling to get accurate today's date string YYYY-MM-DD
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
    if (!rate) return alert("Вкажіть ставку");
    
    const [startH, startM] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);
    
    let totalMinutes = (endH * 60 + endM) - (startH * 60 + startM);
    if (totalMinutes < 0) totalMinutes += 24 * 60; // handle overnight
    
    const workMinutes = Math.max(0, totalMinutes - Number(lunch));
    const workHours = workMinutes / 60;
    const earned = workHours * Number(rate); // Always assumed stored in base currency (CZK)

    addRecord({
      type: 'work',
      date,
      amount: earned,
      details: { hours: workHours, rate: Number(rate) }
    });
    
    alert('Години успішно збережено!');
    // Reset rate optional, but keep it for convenience or reset if wanted.
  };

  return (
    <div className="form-container">
      <h1 style={{marginBottom: '1.5rem'}}>Робочі години</h1>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Дата</label>
          <input type="date" required value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <div className="input-row">
          <div className="form-group">
            <label>Початок роботи</label>
            <input type="time" required value={start} onChange={e => setStart(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Кінець роботи</label>
            <input type="time" required value={end} onChange={e => setEnd(e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label>Час на обід (хвилини)</label>
          <input type="number" required min="0" value={lunch} onChange={e => setLunch(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Ставка на годину (CZK)</label>
          <input type="number" required min="1" step="0.01" value={rate} onChange={e => setRate(e.target.value)} placeholder="Наприклад: 150" />
        </div>
        <button type="submit" className="btn-primary">Зберегти</button>
      </form>
    </div>
  );
}

function AddExpenseView({ addRecord }) {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60000;
  const localISOTime = (new Date(today - offset)).toISOString().split('T')[0];

  const [date, setDate] = useState(localISOTime);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(''); // 'Їжа', 'Розваги', 'Відпочинок', 'Аванс', 'Інше'
  const [comment, setComment] = useState('');

  const handleCategorySelect = (cat) => {
    if (!amount) {
      alert("Спершу вкажіть суму витрат!");
      return;
    }
    
    setCategory(cat);
    
    // Auto submit if not 'Інше'
    if (cat !== 'Інше') {
      submitExpense(cat, '');
    }
  };

  const submitExpense = (selectedCat, note) => {
    addRecord({
      type: selectedCat === 'Аванс' ? 'advance' : 'expense',
      date,
      amount: Number(amount),
      details: { category: selectedCat, comment: note }
    });
    alert(`${selectedCat} успішно додано!`);
    setAmount('');
    setCategory('');
    setComment('');
  };

  const handleManualSubmit = () => {
    if (!amount) return alert("Вкажіть суму");
    submitExpense('Інше', comment);
  };

  return (
    <div className="form-container">
      <h1 style={{marginBottom: '1.5rem'}}>Додаткові витрати</h1>
      
      <div className="form-group">
        <label>Дата</label>
        <input type="date" required value={date} onChange={e => setDate(e.target.value)} />
      </div>
      
      <div className="form-group">
        <label>Сума витрат (CZK)</label>
        <input type="number" required min="1" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" />
      </div>

      <label style={{display: 'block', color: 'var(--text-secondary)', marginBottom: '0.8rem', fontSize: '0.9rem'}}>Категорія</label>
      <div className="category-grid">
        <button className={`category-btn ${category === 'Їжа' ? 'active' : ''}`} onClick={() => handleCategorySelect('Їжа')}>🍔 Їжа</button>
        <button className={`category-btn ${category === 'Розваги' ? 'active' : ''}`} onClick={() => handleCategorySelect('Розваги')}>🎮 Розваги</button>
        <button className={`category-btn ${category === 'Відпочинок' ? 'active' : ''}`} onClick={() => handleCategorySelect('Відпочинок')}>🏖 Відпочинок</button>
        <button className={`category-btn ${category === 'Аванс' ? 'active' : ''}`} onClick={() => handleCategorySelect('Аванс')}>💸 Аванс</button>
        <button className={`category-btn ${category === 'Інше' ? 'active' : ''}`} style={{gridColumn: 'span 2'}} onClick={() => { setCategory('Інше'); }}>📦 Інше</button>
      </div>

      {category === 'Інше' && (
        <div style={{marginTop: '1.5rem', animation: 'slideUp 0.3s ease-out'}}>
          <div className="form-group">
            <label>Коментар (На що пішли кошти?)</label>
            <input type="text" value={comment} onChange={e => setComment(e.target.value)} placeholder="Введіть коментар..." />
          </div>
          <button onClick={handleManualSubmit} className="btn-primary">Додати витрату</button>
        </div>
      )}
    </div>
  );
}

export default App;
