import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { translations } from './i18n.js';
import { OpenSansBase64 } from './vfs_fonts.js';

// Utility to get translated string
const getTranslation = (key, lang) => {
  if (translations[key] && translations[key][lang]) {
    return translations[key][lang];
  }
  return key;
};

export function exportPDF(records, monthString, currency, rates, lang) {
  const doc = new jsPDF();
  
  // Register OpenSans font for Cyrillic support
  doc.addFileToVFS("OpenSans.ttf", OpenSansBase64);
  doc.addFont("OpenSans.ttf", "OpenSans", "normal");
  doc.setFont("OpenSans");

  doc.setFontSize(16);
  // Title
  doc.text(`${getTranslation('report', lang)} - ${monthString}`, 14, 22);

  // Sort records chronologically (ascending) for the PDF
  const sortedRecords = [...records].sort((a, b) => new Date(a.date) - new Date(b.date));

  // 1. Work Shifts Table
  const workRecords = sortedRecords.filter(r => r.type === 'work');
  const workBody = workRecords.map(r => {
    const timeStr = (r.details?.start && r.details?.end) ? `${r.details.start} - ${r.details.end}` : '-';
    const lunchStr = r.details?.lunch !== undefined ? String(r.details.lunch) : '-';
    const rateStr = r.details?.rate !== undefined ? String(r.details.rate) : '-';
    return [
      r.date,
      timeStr,
      lunchStr,
      rateStr,
      r.details?.hours?.toFixed(1) || '0.0'
    ];
  });
  
  const totalHours = workRecords.reduce((acc, r) => acc + (r.details?.hours || 0), 0);
  
  doc.setFontSize(12);
  doc.text(getTranslation('hours', lang), 14, 32);
  
  autoTable(doc, {
    startY: 36,
    head: [[
      getTranslation('date', lang), 
      getTranslation('time_from_to', lang), 
      getTranslation('lunch', lang), 
      getTranslation('rate_hr', lang),
      getTranslation('h', lang)
    ]],
    body: workBody,
    styles: { font: 'OpenSans' },
    headStyles: { fontStyle: 'normal' }
  });
  
  const finalY = doc.lastAutoTable.finalY || 36;
  doc.setFontSize(12);
  doc.text(`${getTranslation('total_hours', lang)}: ${totalHours.toFixed(1)}`, 14, finalY + 10);
  
  // 2. Advances Table
  const advanceRecords = sortedRecords.filter(r => r.type === 'advance' || (r.type === 'expense' && r.details?.category === 'Аванс'));
  const advBody = advanceRecords.map(r => {
    const converted = r.amount * (rates[currency] || 1);
    return [
      r.date,
      `${converted.toFixed(2)} ${currency}`
    ];
  });
  
  const totalAdvances = advanceRecords.reduce((acc, r) => acc + (r.amount * (rates[currency] || 1)), 0);
  
  doc.text(getTranslation('advances', lang), 14, finalY + 25);
  autoTable(doc, {
    startY: finalY + 30,
    head: [[getTranslation('date', lang), getTranslation('amount', lang)]],
    body: advBody,
    styles: { font: 'OpenSans' },
    headStyles: { fontStyle: 'normal' }
  });
  
  const finalY2 = doc.lastAutoTable.finalY || finalY + 30;
  doc.setFontSize(12);
  doc.text(`${getTranslation('total_advances', lang)}: ${totalAdvances.toFixed(2)} ${currency}`, 14, finalY2 + 10);

  doc.save(`${getTranslation('report', lang)}_${monthString}.pdf`);
}
