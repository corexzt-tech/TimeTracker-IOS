# PDF Export Feature Design

## Overview
A client-side PDF export feature for the TimeTracker-IOS PWA that generates a monthly report of hours worked and advances taken.

## Architecture
- **Library:** `jspdf` and `jspdf-autotable`. These are chosen over HTML-to-PDF solutions to ensure crisp text quality, highlightable text, and robust multi-page pagination.
- **Dependencies:** `jspdf` and `jspdf-autotable` will be installed via npm.
- **Component Changes:** 
  - `AnalyticsView` in `App.jsx` will be updated to include an Export button and Modal state.
  - A new utility function (or just logic inside `App.jsx`) will handle the PDF generation.

## User Interface (UX)
1. **Trigger:** A "FileDown" (Download) icon button placed in the `dashboard-header` of `AnalyticsView`, next to the currency selector.
2. **Modal Configuration:**
   - Appears when the export button is clicked.
   - Title: "Експорт звіту за [Month Year]" (localized).
   - Dropdown for **Export Currency** (defaults to the currently selected currency in the dashboard).
   - "Download PDF" primary button.
   - "Cancel" secondary button or 'X' icon.

## Data Structure in PDF
1. **Document Header:** Month and Year (e.g. "Липень 2026").
2. **Work Shifts Table:**
   - Columns: "Дата" (Date), "Час" (Time from-to), "Обід" (Lunch in min), "Відпрацьовано" (Hours worked).
   - Logic: Only include records of type `work`. Time is reconstructed if possible (wait, our `work` records only store `date` (YYYY-MM-DD), `details.hours`, and `details.rate`. We don't store `start`, `end`, and `lunch`! This is a gap in the data model!).
   *SELF-REVIEW FIX INLINE:* We currently do not persist `start`, `end`, and `lunch` in the `records` state. We only store `hours`. Therefore, we can't show "від коли до коли" (from when to when) unless we modify the `addRecord` logic to save these fields. For old records, we will fallback to just displaying the total hours.
3. **Work Shifts Summary:** Text below the table: "Загалом годин: X.X".
4. **Advances Section Title:** "Аванси".
5. **Advances Table:**
   - Columns: "Дата" (Date), "Сума" (Amount converted to the selected export currency).
   - Logic: Filter records where `type === 'advance'` or category is 'Аванс'.
6. **Advances Summary:** Text below the table: "Загалом авансів: XXXX".

## Error Handling
- If the month has no records, the button should either be disabled or export an empty report safely.
- Fallback for old records lacking `start`/`end` times: "N/A" or just display the `hours`.
