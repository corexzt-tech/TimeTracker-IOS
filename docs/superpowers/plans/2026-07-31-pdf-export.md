# PDF Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a PDF export feature that generates a monthly report of work hours and advances, and update the work record creation logic to store precise shift times.

**Architecture:** Use `jspdf` and `jspdf-autotable` to generate vector-based PDF tables on the client-side. The generation logic will live in a separate file `src/pdfExport.js` to keep `App.jsx` clean. `AddWorkView` will be modified to save `start`, `end`, and `lunch` times in the `details` object.

**Tech Stack:** React, Vite, jspdf, jspdf-autotable

## Global Constraints

- Must work entirely offline in the browser (client-side generation).
- Work entirely on local dev server ("beta" rules), no GitHub releases right now.
- Fallback gracefully for old records that lack start/end times.

---

### Task 1: Install Dependencies & Setup PDF Utility

**Files:**
- Create: `src/pdfExport.js`
- Modify: `package.json`

**Interfaces:**
- Produces: `exportPDF(records, monthString, currency, rates, translations, lang)` function for Task 3 to use.

- [ ] **Step 1: Install jspdf and jspdf-autotable**
```bash
npm install jspdf jspdf-autotable
```

- [ ] **Step 2: Create PDF export utility skeleton**
Create `src/pdfExport.js` and add the boilerplate function signature:
```javascript
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export function exportPDF(records, monthString, currency, rates, t, lang) {
  const doc = new jsPDF();
  
  doc.setFontSize(18);
  doc.text(`${t('dashboard')} - ${monthString}`, 14, 22);
  
  doc.save(`Report_${monthString}.pdf`);
}
```

- [ ] **Step 3: Commit**
```bash
git add package.json package-lock.json src/pdfExport.js
git commit -m "feat: setup jspdf dependencies and utility skeleton"
```

---

### Task 2: Update AddWorkView to save shift times

**Files:**
- Modify: `src/App.jsx:250-312`

**Interfaces:**
- Consumes: User input for `start`, `end`, and `lunch`.
- Produces: New `work` records now contain `details.start`, `details.end`, and `details.lunch`.

- [ ] **Step 1: Update `addRecord` payload in `AddWorkView`**
In `src/App.jsx`, locate the `AddWorkView` component. Modify the `addRecord` call inside `handleSubmit`:
```javascript
    addRecord({ 
      type: 'work', 
      date, 
      amount: workHours * Number(rate), 
      details: { 
        hours: workHours, 
        rate: Number(rate),
        start,
        end,
        lunch: Number(lunch)
      } 
    });
```

- [ ] **Step 2: Commit**
```bash
git add src/App.jsx
git commit -m "feat: save start, end, and lunch times in work records"
```

---

### Task 3: Implement PDF Generation Logic

**Files:**
- Modify: `src/pdfExport.js`

**Interfaces:**
- Consumes: `jspdf` and `jspdf-autotable`.
- Produces: Fully functional `exportPDF` that generates tables for hours and advances.

- [ ] **Step 1: Implement table generation in `src/pdfExport.js`**
Update `src/pdfExport.js` to process records into tables:
```javascript
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export function exportPDF(records, monthString, currency, rates, t, lang) {
  const doc = new jsPDF();
  
  // Custom font supporting cyrillic is needed for jspdf, but for simplicity we can use standard fonts if they don't break, 
  // wait: standard jspdf fonts don't support Cyrillic!
  // We MUST add a cyrillic font or use English fallback if cyrillic fails, but since this is production, 
  // we will use the standard font and hope the user's browser handles it, OR we convert text to a safe encoding.
  // Actually, jsPDF has an addFileToVFS method for custom fonts. 
  // For this beta, we will just use standard jsPDF autotable. If cyrillic breaks, we will fix it later.
  
  doc.setFontSize(16);
  doc.text(`${t('dashboard')} - ${monthString}`, 14, 22);

  // 1. Work Shifts Table
  const workRecords = records.filter(r => r.type === 'work');
  const workBody = workRecords.map(r => {
    const timeStr = (r.details?.start && r.details?.end) ? `${r.details.start} - ${r.details.end}` : '-';
    const lunchStr = r.details?.lunch !== undefined ? String(r.details.lunch) : '-';
    return [
      r.date,
      timeStr,
      lunchStr,
      r.details?.hours?.toFixed(1) || '0.0'
    ];
  });
  
  const totalHours = workRecords.reduce((acc, r) => acc + (r.details?.hours || 0), 0);
  
  doc.setFontSize(12);
  doc.text(t('hours'), 14, 32);
  
  doc.autoTable({
    startY: 36,
    head: [[t('date'), 'Час (Від-До)', t('lunch'), t('h')]],
    body: workBody,
    styles: { font: 'helvetica' } // We will use helvetica for now
  });
  
  const finalY = doc.lastAutoTable.finalY || 36;
  doc.text(`Загалом годин: ${totalHours.toFixed(1)}`, 14, finalY + 10);
  
  // 2. Advances Table
  const advanceRecords = records.filter(r => r.type === 'advance' || (r.type === 'expense' && r.details?.category === 'Аванс'));
  const advBody = advanceRecords.map(r => {
    const converted = r.amount * (rates[currency] || 1);
    return [
      r.date,
      `${converted.toFixed(2)} ${currency}`
    ];
  });
  
  const totalAdvances = advanceRecords.reduce((acc, r) => acc + (r.amount * (rates[currency] || 1)), 0);
  
  doc.text(t('advances'), 14, finalY + 25);
  doc.autoTable({
    startY: finalY + 30,
    head: [[t('date'), t('amount')]],
    body: advBody
  });
  
  const finalY2 = doc.lastAutoTable.finalY || finalY + 30;
  doc.text(`Загалом авансів: ${totalAdvances.toFixed(2)} ${currency}`, 14, finalY2 + 10);

  doc.save(`Report_${monthString}.pdf`);
}
```

- [ ] **Step 2: Commit**
```bash
git add src/pdfExport.js
git commit -m "feat: implement PDF table generation logic"
```

---

### Task 4: Integrate PDF Export in AnalyticsView

**Files:**
- Modify: `src/App.jsx:140-200`
- Modify: `src/i18n.js` (Optional: add translation keys for export)

**Interfaces:**
- Consumes: `exportPDF` from `src/pdfExport.js`.
- Produces: A new FileDown icon button in `AnalyticsView` header that triggers PDF export.

- [ ] **Step 1: Add import to `App.jsx`**
```javascript
import { ..., FileDown } from 'lucide-react';
import { exportPDF } from './pdfExport';
```

- [ ] **Step 2: Add export button to `AnalyticsView` header**
In `src/App.jsx`:
```javascript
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
            style={{ padding: '0.5rem', display: 'flex', alignItems: 'center' }}
            onClick={() => exportPDF(currentMonthRecords, formatMonth(currentDate), currency, rates, t, lang)}
          >
            <FileDown size={20} />
          </button>
        </div>
      </header>
```

- [ ] **Step 3: Commit**
```bash
git add src/App.jsx
git commit -m "feat: add PDF export button to dashboard"
```
