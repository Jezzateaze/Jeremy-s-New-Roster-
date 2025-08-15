// Simple roster app with Monday-start week, monthly view, and pay calculations.
// Data is saved in localStorage under 'rosterAppV1'.

const DEFAULT_RATES = {
  weekday_day: 42.0,
  weekday_evening: 44.5,
  weekday_night: 48.5,
  saturday: 57.5,
  sunday: 74.0,
  public_holiday: 88.5,
  sleepover_allowance: 175.0
};

const DEFAULT_STAFF = ["Angela","Chanelle","Rose","Caroline","Nox","Elina","Kayla","Rhet","Nikita","Molly","Felicity"];

// Default weekly pattern (Mon start), times are 24h HH:MM
const DEFAULT_PATTERN = {
  "Mon":[
    {start:"07:30", end:"15:30", type:"regular"},
    {start:"15:00", end:"20:00", type:"regular"},
    {start:"15:30", end:"23:30", type:"regular"},
    {start:"23:30", end:"07:30", type:"sleepover", extraAwake:0}
  ],
  "Tue":[
    {start:"07:30", end:"15:30", type:"regular"},
    {start:"12:00", end:"20:00", type:"regular"},
    {start:"15:30", end:"23:30", type:"regular"},
    {start:"23:30", end:"07:30", type:"sleepover", extraAwake:0}
  ],
  "Wed":[
    {start:"07:30", end:"15:30", type:"regular"},
    {start:"15:00", end:"20:00", type:"regular"},
    {start:"15:30", end:"23:30", type:"regular"},
    {start:"23:30", end:"07:30", type:"sleepover", extraAwake:0}
  ],
  "Thu":[
    {start:"07:30", end:"15:30", type:"regular"},
    {start:"12:00", end:"20:00", type:"regular"},
    {start:"15:30", end:"23:30", type:"regular"},
    {start:"23:30", end:"07:30", type:"sleepover", extraAwake:0}
  ],
  "Fri":[
    {start:"07:30", end:"15:30", type:"regular"},
    {start:"15:00", end:"20:00", type:"regular"},
    {start:"15:30", end:"23:30", type:"regular"},
    {start:"23:30", end:"07:30", type:"sleepover", extraAwake:0}
  ],
  "Sat":[
    {start:"07:30", end:"15:30", type:"regular"},
    {start:"15:00", end:"20:00", type:"regular"},
    {start:"15:30", end:"23:30", type:"regular"},
    {start:"23:30", end:"07:30", type:"sleepover", extraAwake:0}
  ],
  "Sun":[
    {start:"07:30", end:"15:30", type:"regular"},
    {start:"15:00", end:"20:00", type:"regular"},
    {start:"15:30", end:"23:30", type:"regular"},
    {start:"23:30", end:"07:30", type:"sleepover", extraAwake:0}
  ]
};

const STORAGE_KEY = "rosterAppV1";

// QLD public holiday presets for 2025-2028 (Brisbane/Ekka included where noted). Source: Queensland Government public holidays pages.
const QLD_PUBLIC_HOLIDAYS_PRESETS = {
  "2025":[
    "2025-01-01","2025-01-27","2025-04-18","2025-04-19","2025-04-20","2025-04-21","2025-04-25","2025-05-05","2025-08-13","2025-10-06","2025-12-25","2025-12-26"
  ],
  "2026":[
    "2026-01-01","2026-01-26","2026-03-27","2026-03-28","2026-03-29","2026-04-25","2026-05-04","2026-08-12","2026-10-05","2026-12-25","2026-12-26","2026-12-28"
  ],
  "2027":[
    "2027-01-01","2027-01-26","2027-03-26","2027-03-27","2027-03-28","2027-03-29","2027-04-25","2027-05-03","2027-08-11","2027-10-04","2027-12-25","2027-12-26","2027-12-27","2027-12-28"
  ],
  "2028":[
    "2028-01-01","2028-01-26","2028-03-15","2028-03-16","2028-03-17","2028-03-18","2028-04-25","2028-05-01","2028-08-16","2028-10-02","2028-12-25","2028-12-26"
  ]
};
function importQLDPresetForYear(year){
  const list = QLD_PUBLIC_HOLIDAYS_PRESETS[String(year)] || [];
  let count = 0;
  list.forEach(dk=>{ state.publicHolidays[dk] = true; state.phWindows = state.phWindows || {}; /* full day by default */ count++; });
  saveState(); renderCalendarCells(); if(selectedDate) renderDayInspector(); return count;
}


function loadState(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(!raw) return {rates:DEFAULT_RATES, staff:[...DEFAULT_STAFF], roster:{}, publicHolidays:{}, phWindows:{}, overtime:{enabled:false, base:0, t1Mul:1.5, t1Hrs:2, t2Mul:2}};
  try{ return JSON.parse(raw); }catch(e){ return {rates:DEFAULT_RATES, staff:[...DEFAULT_STAFF], roster:{}, publicHolidays:{}, phWindows:{}, overtime:{enabled:false, base:0, t1Mul:1.5, t1Hrs:2, t2Mul:2}}; }
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function pad(n){ return String(n).padStart(2,"0"); }
function dateKey(d){ return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function parseTime(t){ const [h,m] = t.split(":").map(Number); return h*60+m; }
function minutesToHours(min){ return min/60; }

function monStartOfWeek(d){
  const day = (d.getDay()+6)%7; // Mon=0..Sun=6
  const res = new Date(d);
  res.setDate(d.getDate()-day);
  res.setHours(0,0,0,0);
  return res;
}

function isWeekend(d){
  const wd = d.getDay(); // 0 Sun,6 Sat
  return wd===0 || wd===6;
}
function isSaturday(d){ return d.getDay()===6; }
function isSunday(d){ return d.getDay()===0; }
function isWeekday(d){ const wd=d.getDay(); return wd>=1 && wd<=5; }

function shiftCrossesMidnight(startMin, endMin){
  return endMin <= startMin; // assume end next day
}

function classifyShift(date, startStr, endStr, type, isPH){
  if(type==="sleepover"){
    return {class:"sleep", label:"Sleepover"};
  }
  if(isPH) return {class:"ph", label:"Public Holiday"};
  if(isSaturday(date)) return {class:"sat", label:"Saturday"};
  if(isSunday(date)) return {class:"sun", label:"Sunday"};

  // Weekday bands
  const start = parseTime(startStr);
  const end = parseTime(endStr);
  const crosses = shiftCrossesMidnight(start, end);
  if(crosses) return {class:"night", label:"Weekday Night"};
  if(start < 360) return {class:"night", label:"Weekday Night"}; // before 06:00
  if(start >= 1200) return {class:"evening", label:"Weekday Evening"}; // after 20:00
  if(end <= 1200 && start >= 360) return {class:"day", label:"Weekday Daytime"};
  // fallback
  return {class:"night", label:"Weekday Night"};
}

function rateForClassification(state, cls){
  switch(cls){
    case "ph": return state.rates.public_holiday;
    case "sun": return state.rates.sunday;
    case "sat": return state.rates.saturday;
    case "evening": return state.rates.weekday_evening;
    case "day": return state.rates.weekday_day;
    case "night": return state.rates.weekday_night;
    default: return state.rates.weekday_day;
  }
}

function computeShiftHours(startStr, endStr){
  const s = parseTime(startStr);
  const e = parseTime(endStr);
  if(e > s) return minutesToHours(e - s);
  // crosses midnight
  return minutesToHours((24*60 - s) + e);
}


function overlapMinutes(aStart, aEnd, bStart, bEnd){
  // times in minutes 0..1440, can handle cross-midnight by normalizing arrays
  function spanToSegments(s,e){
    if(e>s) return [[s,e]];
    return [[s,1440],[0,e]]; // cross midnight
  }
  const A = spanToSegments(aStart,aEnd), B = spanToSegments(bStart,bEnd);
  let total = 0;
  A.forEach(([as,ae])=>{
    B.forEach(([bs,be])=>{
      const s = Math.max(as,bs), e = Math.min(ae,be);
      if(e>s) total += (e-s);
    });
  });
  return total;
}

function computeShiftPaySplit(state, date, shift, isPH, phWindow){
  if(shift.type==='sleepover'){
    const cls = isPH ? "ph" : (isSaturday(date) ? "sat" : (isSunday(date) ? "sun" : "night"));
    const rate = rateForClassification(state, cls);
    const extra = Number(shift.extraAwake || 0);
    return state.rates.sleepover_allowance + (extra * rate);
  }
  // If full-day PH, simple
  if(isPH && !phWindow){ 
    const rate = state.rates.public_holiday; 
    const hours = computeShiftHours(shift.start, shift.end);
    return hours * rate;
  }

  // If part-day window exists, split: portion inside window at PH rate; remainder at normal classification rate
  const startMin = parseTime(shift.start);
  const endMin = parseTime(shift.end);
  const shiftMins = computeShiftHours(shift.start, shift.end) * 60;
  let phMins = 0;

  if(phWindow){
    const wStart = parseTime(phWindow.start);
    const wEnd = parseTime(phWindow.end);
    phMins = overlapMinutes(startMin, endMin, wStart, wEnd);
  } else {
    phMins = 0;
  }

  // Base classification for non-PH portion
  const {class:cls} = classifyShift(date, shift.start, shift.end, shift.type, false);
  const baseRate = rateForClassification(state, cls);
  const phRate = state.rates.public_holiday;

  const baseMins = Math.max(0, shiftMins - phMins);
  const pay = (phMins/60)*phRate + (baseMins/60)*baseRate;
  return pay;
}

function computeShiftPay(state, date, shift, isPH){
  const dk = dateKey(date);
  const phWindow = state.phWindows && state.phWindows[dk] ? state.phWindows[dk] : null;
  if(shift.type==="sleepover"){
    // $175 includes 2 hours; extraAwake (beyond included) paid at applicable flat rate
    const cls = isPH ? "ph" : (isSaturday(date) ? "sat" : (isSunday(date) ? "sun" : "night"));
    const rate = rateForClassification(state, cls);
    const extra = Number(shift.extraAwake || 0);
    return state.rates.sleepover_allowance + (extra * rate);
  }
  return computeShiftPaySplit(state, date, shift, isPH, phWindow);
}

function computeShiftHoursCount(shift){
  if(shift.type==="sleepover"){
    // count full span as hours for coverage, but pay handled separately
    return computeShiftHours(shift.start, shift.end);
  }
  return computeShiftHours(shift.start, shift.end);
}

// Global state
let state = loadState();


// Queensland (Brisbane) 2025 public holidays (statewide + Ekka Wednesday).
// Sources: QLD Government and Fair Work Ombudsman.
// Note: Christmas Eve is a part-day public holiday (6pm–midnight) – not auto-applied here.
const QLD_BNE_2025_PH = [
  "2025-01-01", // New Year's Day
  "2025-01-27", // Australia Day (Observed)
  "2025-04-18", // Good Friday
  "2025-04-19", // Day after Good Friday (Easter Saturday)
  "2025-04-20", // Easter Sunday
  "2025-04-21", // Easter Monday
  "2025-04-25", // Anzac Day
  "2025-05-05", // Labour Day
  "2025-08-13", // Royal Queensland Show (Brisbane area only)
  "2025-10-06", // King's Birthday
  "2025-12-25", // Christmas Day
  "2025-12-26"  // Boxing Day
];

function importQLD2025PHForVisibleMonth(){
  const y = currentYear, m = currentMonth+1; // 1..12
  let count = 0;
  QLD_BNE_2025_PH.forEach(dk=>{
    const [yy,mm] = dk.split('-').map(Number);
    if(yy===y && mm===m){
      state.publicHolidays[dk] = true;
      count++;
    }
  });
  saveState();
  renderCalendarCells();
  if(selectedDate) renderDayInspector();
  alert(count ? `Marked ${count} public holiday(s) in this month.` : "No QLD (Brisbane) 2025 public holidays fall in this month.");
}

// UI Elements
const monthSelect = document.getElementById('monthSelect');
const yearSelect = document.getElementById('yearSelect');
const calendarEl = document.getElementById('calendar');
const staffListEl = document.getElementById('staffList');
const ratesViewEl = document.getElementById('ratesView');
const selectedDateLabel = document.getElementById('selectedDateLabel');
const publicHolidayToggle = document.getElementById('publicHolidayToggle');
const shiftListEl = document.getElementById('shiftList');
const dayTotalsEl = document.getElementById('dayTotals');
const weekTotalsEl = document.getElementById('weekTotals');
const staffTotalsEl = document.getElementById('staffTotals');
const addStaffBtn = document.getElementById('addStaffBtn');
const newStaffName = document.getElementById('newStaffName');
const addShiftBtn = document.getElementById('addShiftBtn');
const addSleepoverBtn = document.getElementById('addSleepoverBtn');
const resetTemplateBtn = document.getElementById('resetTemplateBtn');
const exportCsvBtn = document.getElementById('exportCsvBtn');
const exportWeeklyBtn = document.getElementById('exportWeeklyBtn');
const importPhBtn = document.getElementById('importPhBtn');
const printBtn = document.getElementById('printBtn');
const saveBtn = document.getElementById('saveBtn');
const templateStyleBtn = document.getElementById('templateStyleBtn');
const printLayoutsBtn = document.getElementById('printLayoutsBtn');
const printDialog = document.getElementById('printDialog');
const printLayoutSelect = document.getElementById('printLayoutSelect');
const printFrom = document.getElementById('printFrom');
const printTo = document.getElementById('printTo');
const printGoBtn = document.getElementById('printGoBtn');

const settingsBtn = document.getElementById('settingsBtn');
const phMgrBtn = document.getElementById('phMgrBtn');
const settingsDialog = document.getElementById('settingsDialog');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const otEnabled = document.getElementById('otEnabled');
const otBase = document.getElementById('otBase');
const otTier1Mul = document.getElementById('otTier1Mul');
const otTier1Hrs = document.getElementById('otTier1Hrs');
const otTier2Mul = document.getElementById('otTier2Mul');

const phStart = document.getElementById('phStart');
const phEnd = document.getElementById('phEnd');
const applyPhWindowBtn = document.getElementById('applyPhWindowBtn');

const phMgrDialog = document.getElementById('phMgrDialog');
const phBulk = document.getElementById('phBulk');
const phImportBtn = document.getElementById('phImportBtn');


// Dialog elements
const shiftDialog = document.getElementById('shiftDialog');
const shiftForm = document.getElementById('shiftForm');
const shiftStaff = document.getElementById('shiftStaff');
const shiftStart = document.getElementById('shiftStart');
const shiftEnd = document.getElementById('shiftEnd');
const shiftType = document.getElementById('shiftType');
const sleepoverExtraWrap = document.getElementById('sleepoverExtraWrap');
const sleepoverExtra = document.getElementById('sleepoverExtra');
const deleteShiftBtn = document.getElementById('deleteShiftBtn');
const saveShiftBtn = document.getElementById('saveShiftBtn');
const shiftDialogTitle = document.getElementById('shiftDialogTitle');

let currentYear, currentMonth; // JS months 0..11
let selectedDate = null;
let editing = {dateKey:null, index:null};

function init(){
  // Month/year pickers (±5 years range around current)
  const today = new Date();
  currentYear = today.getFullYear();
  currentMonth = today.getMonth();
  for(let m=0;m<12;m++){
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = new Date(2025,m,1).toLocaleString(undefined,{month:"long"});
    monthSelect.appendChild(opt);
  }
  for(let y=currentYear-5;y<=currentYear+5;y++){
    const opt = document.createElement('option');
    opt.value = y;
    opt.textContent = y;
    yearSelect.appendChild(opt);
  }
  monthSelect.value = currentMonth;
  yearSelect.value = currentYear;

  document.body.classList.toggle('template-mode', !!state.templateMode);
  renderStaff();
  renderRates();
  renderCalendar();
  attachEvents();

  // Register simple service worker (optional installable experience)
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
}

function attachEvents(){
  monthSelect.addEventListener('change', ()=>{ currentMonth = Number(monthSelect.value); renderCalendar(); });
  yearSelect.addEventListener('change', ()=>{ currentYear = Number(yearSelect.value); renderCalendar(); });
  document.getElementById('prevMonthBtn').addEventListener('click', ()=>{
    if(currentMonth===0){ currentMonth=11; currentYear--; } else currentMonth--;
    monthSelect.value=currentMonth; yearSelect.value=currentYear; renderCalendar();
  });
  document.getElementById('nextMonthBtn').addEventListener('click', ()=>{
    if(currentMonth===11){ currentMonth=0; currentYear++; } else currentMonth++;
    monthSelect.value=currentMonth; yearSelect.value=currentYear; renderCalendar();
  });

  addStaffBtn.addEventListener('click', ()=>{
    const name = newStaffName.value.trim();
    if(!name) return;
    state.staff.push(name);
    newStaffName.value='';
    saveState(); document.body.classList.toggle('template-mode', !!state.templateMode);
  renderStaff();
  });

  addShiftBtn.addEventListener('click', ()=>{
    if(!selectedDate) return;
    const dk = dateKey(selectedDate);
    state.roster[dk] = state.roster[dk] || [];
    state.roster[dk].push({staff:"", start:"09:00", end:"17:00", type:"regular"});
    saveState(); renderDayInspector();
    renderCalendarCells();
  });

  addSleepoverBtn.addEventListener('click', ()=>{
    if(!selectedDate) return;
    const dk = dateKey(selectedDate);
    state.roster[dk] = state.roster[dk] || [];
    state.roster[dk].push({staff:"", start:"23:30", end:"07:30", type:"sleepover", extraAwake:0});
    saveState(); renderDayInspector(); renderCalendarCells();
  });

  resetTemplateBtn.addEventListener('click', ()=>{
    applyDefaultPatternToMonth(currentYear, currentMonth);
    saveState(); renderCalendar(); if(selectedDate) renderDayInspector();
  });

  publicHolidayToggle.addEventListener('change', ()=>{
    if(!selectedDate) return;
    const dk = dateKey(selectedDate);
    state.publicHolidays[dk] = publicHolidayToggle.checked;
    saveState(); renderDayInspector(); renderCalendarCells();
  });

  exportCsvBtn.addEventListener('click', exportCSV);
  exportWeeklyBtn.addEventListener('click', exportWeeklyReport);
  importPhBtn.addEventListener('click', ()=>{ const y = currentYear; const c = importQLDPresetForYear(y); alert(c?`Marked ${c} public holidays for ${y}.`:'No preset for this year.'); });
  printBtn.addEventListener('click', ()=>{ window.print(); });
  templateStyleBtn.addEventListener('click', ()=>{ state.templateMode = !state.templateMode; saveState(); document.body.classList.toggle('template-mode', state.templateMode); });
  printLayoutsBtn.addEventListener('click', ()=>{ printDialog.showModal(); });
  printGoBtn.addEventListener('click', (e)=>{ e.preventDefault(); openPrintView(); });

  settingsBtn.addEventListener('click', ()=>{
    otEnabled.checked = !!state.overtime.enabled;
    otBase.value = state.overtime.base || 0;
    otTier1Mul.value = state.overtime.t1Mul || 1.5;
    otTier1Hrs.value = state.overtime.t1Hrs || 2;
    otTier2Mul.value = state.overtime.t2Mul || 2;
    settingsDialog.showModal();
  });
  saveSettingsBtn.addEventListener('click', (e)=>{
    e.preventDefault();
    state.overtime.enabled = otEnabled.checked;
    state.overtime.base = Number(otBase.value||0);
    state.overtime.t1Mul = Number(otTier1Mul.value||1.5);
    state.overtime.t1Hrs = Number(otTier1Hrs.value||2);
    state.overtime.t2Mul = Number(otTier2Mul.value||2);
    saveState();
    settingsDialog.close();
    updateFooterSummaries();
    renderCalendarCells();
  });

  phMgrBtn.addEventListener('click', ()=>{
    phBulk.value = '';
    phMgrDialog.showModal();
  });
  phImportBtn.addEventListener('click', (e)=>{
    e.preventDefault();
    const lines = phBulk.value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    let count = 0;
    lines.forEach(dk=>{
      if(/^\d{4}-\d{2}-\d{2}$/.test(dk)){ state.publicHolidays[dk]=true; count++; }
    });
    saveState();
    phMgrDialog.close();
    renderCalendarCells();
    if(selectedDate) renderDayInspector();
    alert(`Imported ${count} public holiday date(s).`);
  });

  applyPhWindowBtn.addEventListener('click', ()=>{
    if(!selectedDate) return;
    const dk = dateKey(selectedDate);
    const s = phStart.value || "18:00";
    const e = phEnd.value || "23:59";
    state.phWindows = state.phWindows || {};
    state.phWindows[dk] = {start:s, end:e};
    saveState();
    renderCalendarCells();
    renderDayInspector();
    alert(`Applied PH window ${s}–${e} to ${dk}.`);
  });

  saveBtn.addEventListener('click', ()=>{ saveState(); alert("Saved."); });

  shiftType.addEventListener('change', ()=>{
    sleepoverExtraWrap.classList.toggle('hide', shiftType.value!=='sleepover');
  });
  deleteShiftBtn.addEventListener('click', ()=>{
    if(!editing.dateKey) return;
    const arr = state.roster[editing.dateKey] || [];
    if(editing.index!=null){ arr.splice(editing.index,1); saveState(); shiftDialog.close(); renderDayInspector(); renderCalendarCells();}
  });
  saveShiftBtn.addEventListener('click', (e)=>{
    e.preventDefault();
    if(!editing.dateKey) return;
    const arr = state.roster[editing.dateKey] || [];
    const s = arr[editing.index];
    s.staff = shiftStaff.value;
    s.start = shiftStart.value;
    s.end = shiftEnd.value;
    s.type = shiftType.value;
    if(s.type==='sleepover') s.extraAwake = Number(sleepoverExtra.value||0);
    // Clash check
    const clashes = findOverlapsForStaff(editing.dateKey, editing.index);
    if(clashes.length){
      if(!confirm(`Warning: overlapping shift(s) detected for ${s.staff} on ${editing.dateKey}. Save anyway?`)) return;
    }
    saveState(); shiftDialog.close(); renderDayInspector(); renderCalendarCells();
  });
}

function renderStaff(){
  staffListEl.innerHTML='';
  state.staff.forEach((name,idx)=>{
    const row = document.createElement('div'); row.className='row';
    const input = document.createElement('input'); input.type='text'; input.value=name;
    input.addEventListener('change', ()=>{ state.staff[idx]=input.value.trim(); saveState(); renderDayInspector(); renderCalendarCells(); });
    const del = document.createElement('button'); del.textContent='✕'; del.className='danger';
    del.addEventListener('click', ()=>{
      if(!confirm(`Remove ${name}?`)) return;
      state.staff.splice(idx,1);
      // Remove assignments for this staff
      Object.values(state.roster).forEach(list=>list.forEach(s=>{ if(s.staff===name) s.staff=""; }));
      saveState(); document.body.classList.toggle('template-mode', !!state.templateMode);
  renderStaff(); renderDayInspector(); renderCalendarCells();
    });
    row.append(input, del);
    staffListEl.appendChild(row);
  });
}

function renderRates(){
  const r = state.rates;
  ratesViewEl.innerHTML = `
    <div>Weekday Daytime: $${r.weekday_day.toFixed(2)}/h</div>
    <div>Weekday Evening: $${r.weekday_evening.toFixed(2)}/h</div>
    <div>Weekday Night: $${r.weekday_night.toFixed(2)}/h</div>
    <div>Saturday: $${r.saturday.toFixed(2)}/h</div>
    <div>Sunday: $${r.sunday.toFixed(2)}/h</div>
    <div>Public Holiday: $${r.public_holiday.toFixed(2)}/h</div>
    <div>Sleepover Allowance: $${r.sleepover_allowance.toFixed(2)}/night</div>
  `;
}

function renderCalendar(){
  // Build month grid with Monday as first column
  calendarEl.innerHTML='';
  const first = new Date(currentYear, currentMonth, 1);
  const firstWeekMon = monStartOfWeek(first);
  const last = new Date(currentYear, currentMonth+1, 0);
  const lastWeekSun = new Date(monStartOfWeek(new Date(currentYear, currentMonth+1, 0))); lastWeekSun.setDate(lastWeekSun.getDate()+6);

  // Fill month/year labels
  document.title = `Roster - ${first.toLocaleString(undefined,{month:"long"})} ${currentYear}`;

  // Loop days from firstWeekMon to lastWeekSun
  const cellTemplate = document.getElementById('cellTemplate');
  const days = [];
  for(let d=new Date(firstWeekMon); d<=lastWeekSun; d.setDate(d.getDate()+1)){
    days.push(new Date(d));
  }
  days.forEach(d=>{
    const dk = dateKey(d);
    const node = cellTemplate.content.firstElementChild.cloneNode(true);
    node.querySelector('.date').textContent = d.toLocaleDateString(undefined,{weekday:'long'}) + ' ' + d.getDate();
    const phCb = node.querySelector('.ph-checkbox');
    phCb.checked = !!state.publicHolidays[dk];
    phCb.addEventListener('change', (e)=>{
      state.publicHolidays[dk] = e.target.checked;
      saveState(); if(selectedDate && dateKey(selectedDate)===dk){ publicHolidayToggle.checked = e.target.checked; renderDayInspector(); }
      renderCalendarCells();
    });

    node.addEventListener('click', ()=>{ selectedDate = d; renderDayInspector(); selectCell(dk); });

    node.dataset.dk = dk;
    calendarEl.appendChild(node);
  });

  renderCalendarCells();
  // Select today by default
  selectedDate = new Date(currentYear, currentMonth, new Date().getDate());
  renderDayInspector();
  selectCell(dateKey(selectedDate));
}

function selectCell(dk){
  document.querySelectorAll('.cell.selected').forEach(c=>c.classList.remove('selected'));
  const found = Array.from(calendarEl.children).find(c=>c.dataset.dk===dk);
  if(found) found.classList.add('selected');
}

function renderCalendarCells(){
  Array.from(calendarEl.children).forEach(cell=>{
    const dk = cell.dataset.dk;
    const dParts = dk.split('-').map(Number);
    const d = new Date(dParts[0], dParts[1]-1, dParts[2]);
    const isPH = !!state.publicHolidays[dk];
    const shiftsWrap = cell.querySelector('.shifts');
    const totalEl = cell.querySelector('.cell-total');
    shiftsWrap.innerHTML='';
    // Create 4 fixed rows to mirror template
    const rows = [0,1,2,3].map(()=>{ const r = document.createElement('div'); r.className='shift-row'; shiftsWrap.appendChild(r); return r; });
    let dayTotal = 0; let dayHours = 0;
    (state.roster[dk]||[]).forEach((shift, idx)=>{
      const {class:cls, label} = classifyShift(d, shift.start, shift.end, shift.type, isPH);
      const pay = computeShiftPay(state, d, shift, isPH);
      dayTotal += pay;
      const div = document.createElement('div');
      div.className = `shift-pill ${cls}${shift.type==='sleepover'?' sleep':''}`;
      const targetRow = rows[Math.min(idx, rows.length-1)];
      const hours = computeShiftHoursCount(shift);
      dayHours += hours;
      div.innerHTML = `
        <span class="time">${shift.start}–${shift.end}</span>
        <span class="staff">${shift.staff || 'Unassigned'}</span>
        <span class="badge">${label}</span>
        <span class="pay">${hours.toFixed(1)} hrs · $${pay.toFixed(2)}</span>
      `;
      div.addEventListener('click', (e)=>{
        e.stopPropagation();
        openShiftDialog(dk, idx);
      });
      targetRow.appendChild(div);
    });
    totalEl.textContent = `Total: ${dayHours.toFixed(1)} hrs · $${dayTotal.toFixed(2)}`;
  });

  updateFooterSummaries();
}

function renderDayInspector(){
  if(!selectedDate){
    selectedDateLabel.textContent = '—'; shiftListEl.innerHTML=''; return;
  }
  const dk = dateKey(selectedDate);
  selectedDateLabel.textContent = new Date(dk).toDateString();
  publicHolidayToggle.checked = !!state.publicHolidays[dk];

  shiftListEl.innerHTML='';
  const list = state.roster[dk] || [];
  // Staff dropdown options
  const options = ['<option value=""></option>'].concat(state.staff.map(n=>`<option value="${n}">${n}</option>`)).join('');

  let dayHours = 0, dayPay = 0;
  list.forEach((s, idx)=>{
    const row = document.createElement('div'); row.className='shift-pill ' + classifyShift(selectedDate, s.start, s.end, s.type, !!state.publicHolidays[dk]).class + (s.type==='sleepover'?' sleep':'');
    row.style.cursor='pointer';
    const pay = computeShiftPay(state, selectedDate, s, !!state.publicHolidays[dk]);
    dayPay += pay;
    dayHours += computeShiftHoursCount(s);

    row.innerHTML = `
      <div class="row" style="width:100%">
        <div class="time">${s.start}–${s.end}</div>
        <div class="staff">${s.staff || 'Unassigned'}</div>
        <div class="pay">$${pay.toFixed(2)}</div>
      </div>
    `;
    row.addEventListener('click', ()=>openShiftDialog(dk, idx));
    shiftListEl.appendChild(row);
  });

  dayTotalsEl.textContent = `Coverage hours (incl. sleepover span): ${dayHours.toFixed(2)}h\nDay pay total: $${dayPay.toFixed(2)}`;
  updateFooterSummaries();
}


function timeSegments(startStr, endStr){
  const s = parseTime(startStr), e = parseTime(endStr);
  if(e > s) return [[s,e]];
  return [[s,1440],[0,e]];
}
function segmentsOverlap(a, b){
  return a.some(([as,ae])=> b.some(([bs,be])=> Math.min(ae,be) > Math.max(as,bs)));
}
function findOverlapsForStaff(dk, idxToSave){
  const list = state.roster[dk] || [];
  const s = list[idxToSave];
  if(!s || !s.staff) return [];
  const segs = timeSegments(s.start, s.end);
  const clashes = [];
  list.forEach((other, i)=>{
    if(i===idxToSave) return;
    if(other.staff !== s.staff) return;
    const oSegs = timeSegments(other.start, other.end);
    if(segmentsOverlap(segs, oSegs)) clashes.push(i);
  });
  // Also check previous day sleepover spilling in
  const dParts = dk.split('-').map(Number);
  const d = new Date(dParts[0], dParts[1]-1, dParts[2]);
  const prev = new Date(d); prev.setDate(prev.getDate()-1);
  const prevKey = dateKey(prev);
  (state.roster[prevKey]||[]).forEach((other,i)=>{
    if(other.staff !== s.staff) return;
    const oSegs = timeSegments(other.start, other.end);
    // consider that shift from prev day is anchored at prev day; segmentsOverlap already handles midnight
    if(segmentsOverlap(segs, oSegs)) clashes.push(`prev:${i}`);
  });
  return clashes;
}

function openShiftDialog(dk, idx){
  editing.dateKey = dk; editing.index = idx;
  const s = state.roster[dk][idx];
  // Fill staff select
  shiftStaff.innerHTML = '<option value=""></option>' + state.staff.map(n=>`<option value="${n}">${n}</option>`).join('');
  shiftStaff.value = s.staff || "";
  shiftStart.value = s.start;
  shiftEnd.value = s.end;
  shiftType.value = s.type;
  sleepoverExtraWrap.classList.toggle('hide', s.type!=='sleepover');
  sleepoverExtra.value = s.type==='sleepover' ? (s.extraAwake||0) : 0;
  shiftDialogTitle.textContent = `Edit Shift — ${dk}`;
  shiftDialog.showModal();
}

function applyDefaultPatternToMonth(year, month){
  // Fill every day of month with template from DEFAULT_PATTERN based on weekday
  const first = new Date(year, month, 1);
  const last = new Date(year, month+1, 0);
  for(let d=new Date(year, month, 1); d<=last; d.setDate(d.getDate()+1)){
    const wd = d.getDay(); // 0 Sun,1 Mon..
    const name = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][wd];
    const dk = dateKey(d);
    state.roster[dk] = (DEFAULT_PATTERN[name]||[]).map(sh=>({staff:"", ...sh}));
    // Sleepover belongs to the starting day (e.g., 23:30–07:30 -> pay sits on starting day)
  }
}

function updateFooterSummaries(){
  // Week totals for visible month weeks (Mon-start). Also per-staff totals across whole visible month.
  const first = new Date(currentYear, currentMonth, 1);
  const last = new Date(currentYear, currentMonth+1, 0);
  let weekSummary = "";
  let staffTotals = {}; // name -> {hours, pay}
  state.staff.forEach(n=>staffTotals[n]={hours:0, pay:0});
  let perStaffEntries = {}; state.staff.forEach(n=>perStaffEntries[n]=[]);

  // Iterate all days of month
  for(let d=new Date(first); d<=last; d.setDate(d.getDate()+1)){
    const dk = dateKey(d);
    const isPH = !!state.publicHolidays[dk];
    const weekStart = monStartOfWeek(d);
    const weekLabel = `${weekStart.toLocaleDateString()}–${new Date(weekStart.getFullYear(),weekStart.getMonth(),weekStart.getDate()+6).toLocaleDateString()}`;
    if(!weekSummary.includes(weekLabel)) weekSummary += `\nWeek ${weekLabel}\n`;

    let dayPay = 0;
    (state.roster[dk]||[]).forEach(s=>{
      const pay = computeShiftPay(state, d, s, isPH);
      dayPay += pay;
      if(s.staff){
        const cls = classifyShift(d, s.start, s.end, s.type, isPH).class;
        const hoursWorked = s.type==='sleepover' ? Number(s.extraAwake||0) : computeShiftHoursCount(s);
        const baseRate = rateForClassification(state, cls);
        perStaffEntries[s.staff].push({staff:s.staff, date: dateKey(d), pay: pay, hoursWork: hoursWorked, rateClass: cls, isSleepover: s.type==='sleepover', extraAwakeHours: Number(s.extraAwake||0), baseRatePerHour: baseRate});
      }
    });
    weekSummary += `  ${d.toDateString()}: $${dayPay.toFixed(2)}\n`;
  }

  weekTotalsEl.textContent = weekSummary.trim() || "No shifts this month.";

  // Staff totals with overtime
  let staffText = "Staff totals (this month):\n";
  Object.entries(perStaffEntries).forEach(([name,entries])=>{
    const rawPay = entries.reduce((a,e)=>a+e.pay,0);
    const otPay = applyOvertime(state, entries);
    const hours = entries.reduce((a,e)=>a + (e.isSleepover ? (e.extraAwakeHours||0) : e.hoursWork), 0);
    staffText += `  ${name}: ${hours.toFixed(2)}h — $${otPay.toFixed(2)}\n`;
  });
  staffTotalsEl.textContent = staffText.trim();
}


function applyOvertime(state, entries){
  // entries: array of {staff, date, pay, hoursWork, rateClass, isSleepover, extraAwakeHours}
  // Overtime counts only 'hoursWork' (non-sleepover hours + extraAwakeHours). Sleepover allowance not counted.
  if(!state.overtime || !state.overtime.enabled) return entries.reduce((acc,e)=>acc+e.pay,0);
  const base = Number(state.overtime.base||0);
  const t1Hrs = Number(state.overtime.t1Hrs||0);
  const t1Mul = Number(state.overtime.t1Mul||1);
  const t2Mul = Number(state.overtime.t2Mul||1);

  // Group by staff + week (Mon-Sun)
  const groups = new Map();
  for(const e of entries){
    const wk = monStartOfWeek(new Date(e.date));
    const wkKey = `${e.staff}|${dateKey(wk)}`;
    if(!groups.has(wkKey)) groups.set(wkKey, []);
    groups.get(wkKey).push(e);
  }

  let total = 0;
  for(const arr of groups.values()){
    // sort by date (stable)
    arr.sort((a,b)=> new Date(a.date)-new Date(b.date));
    let used = 0;
    for(const e of arr){
      const hours = e.hoursWork; // not including sleepover allowance time
      const basePayRate = e.baseRatePerHour || null;
      if(!basePayRate || hours<=0){ total += e.pay; continue; }

      // Split hours into normal/tier1/tier2 based on cumulative "used"
      let normal = 0, t1=0, t2=0;
      const afterBase = Math.max(0, used - base);
      const remainingToBase = Math.max(0, base - used);

      // normal first
      const normalTake = Math.min(remainingToBase, hours);
      normal += normalTake;

      let rem = hours - normalTake;
      // tier1 next
      const tier1Remaining = Math.max(0, t1Hrs - Math.max(0, used + normal - base));
      const t1Take = Math.min(rem, tier1Remaining);
      t1 += t1Take;
      rem -= t1Take;
      // rest tier2
      t2 += Math.max(0, rem);

      used += hours;

      // compute pay components; e.pay may already include PH/Sat/Sun rates; we adjust by multipliers relative to base hourly rate segment.
      // For simplicity, we recalc this entry's pay assuming baseRatePerHour, then apply multipliers to segments.
      const baseSegmentPay = hours * basePayRate;
      const normalPay = normal * basePayRate;
      const t1Pay = t1 * basePayRate * t1Mul;
      const t2Pay = t2 * basePayRate * t2Mul;

      // But original e.pay could reflect PH higher rate. To avoid underpaying, we take max(original, recomputed with multipliers applied to base)...
      // Simpler: If e.rateClass is PH/Sat/Sun, keep original e.pay (they are already higher); else apply OT multipliers.
      if(e.rateClass==='ph' || e.rateClass==='sat' || e.rateClass==='sun'){
        total += e.pay;
      }else{
        // determine non-PH classification base rate we used to compute e.pay
        // if baseRatePerHour present, recalc with OT tiers
        total += normalPay + t1Pay + t2Pay;
      }
    }
  }
  return total;
}

function exportCSV(){
  // Export all shifts for current month to CSV
  const rows = [["Date","Day","Public Holiday","Start","End","Type","Staff","Hours","Rate Class","Pay"]];
  const first = new Date(currentYear, currentMonth, 1);
  const last = new Date(currentYear, currentMonth+1, 0);
  for(let d=new Date(first); d<=last; d.setDate(d.getDate()+1)){
    const dk = dateKey(d);
    const isPH = !!state.publicHolidays[dk];
    (state.roster[dk]||[]).forEach(s=>{
      const cls = classifyShift(d, s.start, s.end, s.type, isPH).class;
      const hours = computeShiftHoursCount(s);
      const pay = computeShiftPay(state, d, s, isPH);
      rows.push([dk, d.toLocaleDateString(undefined,{weekday:'short'}), isPH ? "Yes" : "No", s.start, s.end, s.type, s.staff, hours.toFixed(2), cls, pay.toFixed(2)]);
    });
  }
  const csv = rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], {type:"text/csv"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `roster_${currentYear}_${currentMonth+1}.csv`; a.click();
  setTimeout(()=>URL.revokeObjectURL(url), 2000);
}

function exportWeeklyReport(){
  // Export a simple text weekly summary for the current month, grouped Monday-Sunday
  let txt = `Weekly Pay Report for ${new Date(currentYear, currentMonth, 1).toLocaleString(undefined,{month:'long', year:'numeric'})}\n\n`;
  const first = new Date(currentYear, currentMonth, 1);
  const last = new Date(currentYear, currentMonth+1, 0);
  for(let weekStart = monStartOfWeek(first); weekStart <= last; weekStart.setDate(weekStart.getDate()+7)){
    const weekEnd = new Date(weekStart); weekEnd.setDate(weekEnd.getDate()+6);
    txt += `Week ${weekStart.toLocaleDateString()}–${weekEnd.toLocaleDateString()}\n`;
    let weekTotal = 0;
    for(let d=new Date(weekStart); d<=weekEnd; d.setDate(d.getDate()+1)){
      if(d.getMonth()!==currentMonth) continue;
      const dk = dateKey(d);
      const isPH = !!state.publicHolidays[dk];
      let dayTotal = 0;
      (state.roster[dk]||[]).forEach(s=> dayTotal += computeShiftPay(state, d, s, isPH));
      txt += `  ${d.toDateString()}: $${dayTotal.toFixed(2)}\n`;
      weekTotal += dayTotal;
    }
    txt += `  Week Total: $${weekTotal.toFixed(2)}\n\n`;
  }
  const blob = new Blob([txt], {type:"text/plain"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `weekly_report_${currentYear}_${currentMonth+1}.txt`; a.click();
  setTimeout(()=>URL.revokeObjectURL(url), 2000);
}

// Initialize selected month with default pattern if empty when first run
(function bootstrap(){
  const now = new Date();
  currentYear = now.getFullYear();
  currentMonth = now.getMonth();
  // If roster is empty for this month, apply default
  const testDay = new Date(currentYear, currentMonth, 1);
  let monthHasData = false;
  const last = new Date(currentYear, currentMonth+1, 0);
  for(let d=new Date(testDay); d<=last; d.setDate(d.getDate()+1)){
    if(state.roster[dateKey(d)] && state.roster[dateKey(d)].length>0){ monthHasData=true; break; }
  }
  if(!monthHasData){
    applyDefaultPatternToMonth(currentYear, currentMonth);
    saveState();
  }
})();

window.addEventListener('DOMContentLoaded', init);
