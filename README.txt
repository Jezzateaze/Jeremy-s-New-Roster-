# Shift Roster & Pay Calculator (Local Web App)

This is a single-file web app you can open in any modern browser (Chrome, Safari, Edge). It stores your data in your browser (localStorage).

## Features
- Monday start of week, monthly calendar
- Adjustable shift slots and start/finish times
- Assign staff per shift; add/remove staff
- Public holiday toggle per day
- Automatic pay calculations with your rates:
  - Weekday Daytime ($42/h)
  - Weekday Evening ($44.50/h)
  - Weekday Night ($48.50/h)
  - Saturday ($57.50/h)
  - Sunday ($74/h)
  - Public Holiday ($88.50/h)
  - Sleepover Allowance $175/night (includes 2h; extra awake time paid at applicable flat rate)
- Per-day totals, per-week summary, and per-staff monthly totals
- Export CSV and weekly text report
- Print-friendly view
- Installable as a lightweight PWA (optional)

## How to Use
1. Download the ZIP and extract it.
2. Open `index.html` in your browser.
3. Click **Apply Default Pattern** to pre-fill the month with your provided 24/7 pattern.
4. Click any day cell to edit shifts. Click a shift to change staff/times/type.
5. Toggle **PH** at the top of a day cell or in the right panel to mark Public Holidays.
6. Use **Export CSV** or **Weekly Pay Report** for summaries.
7. Click **Save** to persist changes (auto-saved as well).

## Notes
- Sleepover extra awake hours are paid at: Public Holiday/Saturday/Sunday rate when applicable; otherwise Weekday Night rate.
- Sleepover span hours count toward coverage hours in the day inspector, but pay is allowance + extra awake time only.
- All data lives in your browser. To transfer to another device, export CSV or copy the localStorage JSON via DevTools.

