import { useState, useEffect, useMemo } from 'react';
import { BarChart3, Plus, WalletCards, Coffee, Gamepad2, Palmtree, Banknote, Package, ChevronLeft, ChevronRight, Trash2, Clock, CheckCircle2, TrendingUp, TrendingDown, LayoutDashboard } from 'lucide-react';
import './index.css';

const CURRENCIES = {
  CZK: { symbol: 'Kč', name: 'Чеська крона' },
  UAH: { symbol: '₴', name: 'Гривня' },
  USD: { symbol: '$', name: 'Долар' },
  EUR: { symbol: '€', name: 'Євро' }
};

function App() {
  const [activeTab, setActiveTab] = useState('analytics');
  
  const [records, setRecords] = useState(() => {
    const saved = localStorage.getItem('timeTrackerRecords');
    return saved ? JSON.parse(saved) : [];
  });
  
  const [currency, setCurrency] = useState('CZK');
  const [rates, setRates] = useState({ CZK: 1, UAH: 1.7, USD: 0.043, EUR: 0.04 });
  const [currentDate, setCurrentDate] = useState(new Date());

  useEffect(() => {
    localStorage.setItem('timeTrackerRecords', JSON.stringify(records));
  }, [records]);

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

      <nav className="floating-dock">
        <button className={activeTab === 'analytics' ? 'active' : ''} onClick={() => setActiveTab('analytics')}>
          <LayoutDashboard size={24} strokeWidth={2.5} />
          <span>Аналітика</span>
        </button>
        <button className="main-action" onClick={() => setActiveTab('addWork')}>
          <div className="add-btn-inner">
            <Plus size={32} strokeWidth={3} />
          </div>
        </button>
        <button className={activeTab === 'addExpense' ? 'active' : ''} onClick={() => setActiveTab('addExpense')}>
          <WalletCards size={24} strokeWidth={2.5} />
          <span>Витрати</span>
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
    return date.toLocaleString('uk-UA', { month: 'long', year: 'numeric' }).replace(/ р\./, '');
  };

  return (
    <div className="fade-in">
      <header className="dashboard-header">
        <div className="header-title">
          <h1>Дашборд</h1>
          <p>Ваша фінансова картина</p>
        </div>
        <select className="sleek-select" value={currency} onChange={e => setCurrency(e.target.value)}>
          {Object.keys(CURRENCIES).map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </header>

      <div className="month-controller">
        <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))}><ChevronLeft /></button>
        <h2>{formatMonth(currentDate)}</h2>
        <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))}><ChevronRight /></button>
      </div>

      <div className="bento-grid">
        <div className="bento-card hero-card">
          <div className="bento-icon"><WalletCards size={20} /></div>
          <h3>У кишені</h3>
          <div className={`${inPocket >= 0 ? 'value-positive' : 'value-negative'} huge-value`}>
            {inPocket >= 0 ? '+' : ''}{formatMoney(inPocket)}
          </div>
          <div className="card-subtitle">Всі аванси мінус витрати</div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><Clock size={20} /></div>
          <div className="bento-header-row">
            <h3>Години</h3>
            <select value={hoursFilter} onChange={e => setHoursFilter(e.target.value)} className="micro-select">
              <option value="ALL">Всі</option>
              {uniqueRates.map(rate => (<option key={rate} value={rate}>{rate}</option>))}
            </select>
          </div>
          <div className="value-neutral">{filteredHours.toFixed(1)} <span className="unit">год</span></div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><TrendingUp size={20} /></div>
          <h3>Зароблено</h3>
          <div className="value-neutral">{formatMoney(gross)}</div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><Banknote size={20} /></div>
          <h3>Аванси</h3>
          <div className="value-positive">+{formatMoney(advanceAmount)}</div>
        </div>

        <div className="bento-card">
          <div className="bento-icon"><TrendingDown size={20} /></div>
          <h3>Витрати</h3>
          <div className="value-negative">-{formatMoney(expenseAmount)}</div>
        </div>

        <div className="bento-card hero-card" style={{ padding: '1.5rem', gridRow: 'auto' }}>
          <div className="bento-icon" style={{ margin: '0 auto 0.5rem', width: '38px', height: '38px' }}><CheckCircle2 size={20} /></div>
          <h3>До виплати (Чистими)</h3>
          <div className="value-positive huge-value" style={{ fontSize: '2.2rem' }}>{formatMoney(net)}</div>
        </div>
      </div>

      <h3 className="section-title">Історія операцій</h3>
      {currentMonthRecords.length === 0 ? (
        <div className="empty-state">
          <Package size={48} strokeWidth={1} />
          <p>Немає записів за цей місяць</p>
        </div>
      ) : (
        <div className="history-list">
          {currentMonthRecords.map(record => (
            <div key={record.id} className="history-item">
              <div className="history-info">
                <div className="history-icon">
                  {record.type === 'work' ? <Clock size={18} /> : 
                   (record.type === 'advance' || (record.type === 'expense' && record.details?.category === 'Аванс')) ? <Banknote size={18} /> : 
                   <WalletCards size={18} />}
                </div>
                <div>
                  <h4>
                    {record.type === 'work' ? 'Зміна' : 
                     (record.type === 'advance' || (record.type === 'expense' && record.details?.category === 'Аванс')) ? 'Аванс' : 
                     record.details?.category || 'Витрата'}
                  </h4>
                  <p>
                    {new Date(record.date).toLocaleDateString('uk-UA', {day: 'numeric', month: 'short'})} 
                    {record.type === 'work' && ` • ${record.details.hours.toFixed(1)} год`}
                    {record.type === 'expense' && record.details?.comment && ` • ${record.details.comment}`}
                  </p>
                </div>
              </div>
              <div className="history-actions">
                <div className={record.type === 'work' || record.type === 'advance' || (record.type === 'expense' && record.details?.category === 'Аванс') ? 'value-positive' : 'value-negative'}>
                  {record.type === 'work' || record.type === 'advance' || (record.type === 'expense' && record.details?.category === 'Аванс') ? '+' : '-'}{formatMoney(record.amount)}
                </div>
                <button className="delete-btn" onClick={() => deleteRecord(record.id)}><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AddWorkView({ addRecord }) {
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
    if (totalMinutes < 0) totalMinutes += 24 * 60;
    const workMinutes = Math.max(0, totalMinutes - Number(lunch));
    const workHours = workMinutes / 60;
    addRecord({ type: 'work', date, amount: workHours * Number(rate), details: { hours: workHours, rate: Number(rate) } });
    alert('Години успішно збережено!');
  };

  return (
    <div className="fade-in">
      <header className="dashboard-header">
        <div className="header-title">
          <h1>Додати зміну</h1>
          <p>Зафіксуйте свій робочий час</p>
        </div>
      </header>
      
      <form className="modern-form" onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Дата</label>
          <input type="date" required value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <div className="input-row">
          <div className="form-group">
            <label>Початок</label>
            <input type="time" required value={start} onChange={e => setStart(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Кінець</label>
            <input type="time" required value={end} onChange={e => setEnd(e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label>Обід (хв)</label>
          <input type="number" required min="0" value={lunch} onChange={e => setLunch(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Ставка (за год)</label>
          <input type="number" required min="1" step="0.01" value={rate} onChange={e => setRate(e.target.value)} placeholder="150" />
        </div>
        <button type="submit" className="btn-primary">
          <CheckCircle2 size={20} /> Зберегти зміну
        </button>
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
  const [category, setCategory] = useState(''); 
  const [comment, setComment] = useState('');

  const categories = [
    { name: 'Їжа', icon: <Coffee size={18} /> },
    { name: 'Розваги', icon: <Gamepad2 size={18} /> },
    { name: 'Відпочинок', icon: <Palmtree size={18} /> },
    { name: 'Аванс', icon: <Banknote size={18} /> },
    { name: 'Інше', icon: <Package size={18} /> }
  ];

  const handleCategorySelect = (cat) => {
    if (!amount) return alert("Спершу вкажіть суму витрат!");
    setCategory(cat);
    if (cat !== 'Інше') submitExpense(cat, '');
  };

  const submitExpense = (selectedCat, note) => {
    addRecord({
      type: selectedCat === 'Аванс' ? 'advance' : 'expense',
      date,
      amount: Number(amount),
      details: { category: selectedCat, comment: note }
    });
    alert(`${selectedCat} успішно додано!`);
    setAmount(''); setCategory(''); setComment('');
  };

  return (
    <div className="fade-in">
      <header className="dashboard-header">
        <div className="header-title">
          <h1>Витрати</h1>
          <p>Фіксуйте рух коштів</p>
        </div>
      </header>
      
      <div className="modern-form">
        <div className="form-group">
          <label>Дата</label>
          <input type="date" required value={date} onChange={e => setDate(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Сума</label>
          <div className="amount-input-wrapper">
            <input type="number" required min="1" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" />
          </div>
        </div>

        <label className="category-label">Категорія</label>
        <div className="category-grid">
          {categories.map(cat => (
            <button 
              key={cat.name} 
              className={`category-btn ${category === cat.name ? 'active' : ''}`} 
              onClick={() => handleCategorySelect(cat.name)}
            >
              {cat.icon} {cat.name}
            </button>
          ))}
        </div>

        {category === 'Інше' && (
          <div className="other-comment-box fade-in">
            <div className="form-group">
              <label>Коментар</label>
              <input type="text" value={comment} onChange={e => setComment(e.target.value)} placeholder="На що пішли кошти?" />
            </div>
            <button onClick={() => { if(!amount) alert("Вкажіть суму"); else submitExpense('Інше', comment); }} className="btn-primary">
              <CheckCircle2 size={20} /> Додати витрату
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
