'use strict';

/* ============================================================
   Paisa — Part 1: utilities, storage, state, navigation
   ============================================================ */

/* ---------- tiny helpers ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const pad2 = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));

const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

/* ---------- money ---------- */
const nf0 = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function fmt(paise) {
  const neg = paise < 0;
  const a = Math.abs(Math.round(paise));
  const str = a % 100 === 0 ? nf0.format(a / 100) : nf2.format(a / 100);
  return `${neg ? '−' : ''}₹${str}`;
}

function groupIndian(digits) {
  digits = String(digits || '');
  if (!digits) return '';
  const last3 = digits.slice(-3);
  const rest = digits.slice(0, -3);
  return rest ? rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + last3 : last3;
}

function groupAmountStr(s) {
  if (!s) return '0';
  const [int, dec] = s.split('.');
  const cleanInt = (int || '').replace(/^0+(?=\d)/, '');
  const grouped = groupIndian(cleanInt) || '0';
  return s.includes('.') ? `${grouped}.${dec ?? ''}` : grouped;
}

function parsePaise(str) {
  const clean = String(str || '').replace(/[^\d.]/g, '');
  const v = parseFloat(clean);
  return isFinite(v) ? Math.round(v * 100) : 0;
}

function paiseToStr(paise) {
  const amt = (Math.round(Number(paise) || 0)) / 100;
  return Number.isInteger(amt) ? String(amt) : amt.toFixed(2);
}

/* ---------- dates ---------- */
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
function ymNow() { return todayISO().slice(0, 7); }
function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
function addMonths(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}
function daysInMonth(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}
function monthShort(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}
function monthLong(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}
function monthNameShort(ym) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short' });
}
function dayLabel(iso) {
  const t = todayISO();
  if (iso === t) return 'Today';
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yIso = `${y.getFullYear()}-${pad2(y.getMonth() + 1)}-${pad2(y.getDate())}`;
  if (iso === yIso) return 'Yesterday';
  return parseISO(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

/* ---------- categories ---------- */
const DEFAULT_CATS = [
  { id: 'food', name: 'Food & Dining', emoji: '🍛', color: '#E07A3F', type: 'expense' },
  { id: 'other-spends', name: 'Other spends', emoji: '🧾', color: '#B5853C', type: 'expense' },
  { id: 'groceries', name: 'Groceries', emoji: '🛒', color: '#7BA05B', type: 'expense' },
  { id: 'transport', name: 'Transport', emoji: '🛺', color: '#4E8BD6', type: 'expense' },
  { id: 'rent', name: 'Rent & Home', emoji: '🏠', color: '#8C6FC4', type: 'expense' },
  { id: 'emi', name: 'EMI', emoji: '🏦', color: '#C0567C', type: 'expense' },
  { id: 'sip', name: 'SIP', emoji: '📈', color: '#2F9E8F', type: 'expense' },
  { id: 'utilities', name: 'Utilities', emoji: '💡', color: '#D9A93E', type: 'expense' },
  { id: 'shopping', name: 'Shopping', emoji: '🛍️', color: '#D96A93', type: 'expense' },
  { id: 'fun', name: 'Entertainment', emoji: '🎬', color: '#5FA8A0', type: 'expense' },
  { id: 'health', name: 'Health', emoji: '💊', color: '#D45D5D', type: 'expense' },
  { id: 'education', name: 'Education', emoji: '📚', color: '#6C7BD1', type: 'expense' },
  { id: 'subs', name: 'Subscriptions', emoji: '📱', color: '#B08968', type: 'expense' },
  { id: 'travel', name: 'Travel', emoji: '✈️', color: '#3FA3B5', type: 'expense' },
  { id: 'other', name: 'Other', emoji: '✨', color: '#8B9299', type: 'expense' },
  { id: 'salary', name: 'Salary', emoji: '💼', color: '#2E9E6B', type: 'income' },
  { id: 'business', name: 'Business', emoji: '💰', color: '#3FA3B5', type: 'income' },
  { id: 'gifts', name: 'Gifts', emoji: '🎁', color: '#D96A93', type: 'income' },
  { id: 'other-in', name: 'Other income', emoji: '🪙', color: '#8B9299', type: 'income' }
];

const EMOJIS = ['🍛', '🍜', '☕', '🍔', '🥗', '🛒', '🛺', '🚕', '🚗', '⛽', '🏠', '💡', '📱', '💻', '🎬', '🎮', '🛍️', '👕', '💊', '🏥', '📚', '✏️', '✈️', '🏖️', '🎁', '🐶', '🧾', '💰', '💼', '🏦', '📈', '✨'];
const COLORS = ['#E07A3F', '#7BA05B', '#4E8BD6', '#8C6FC4', '#D9A93E', '#D96A93', '#5FA8A0', '#D45D5D', '#6C7BD1', '#B08968', '#3FA3B5', '#8B9299'];

/* Monthly plan defaults — applied automatically to every month.
   These are example starter numbers only; enter your own in Settings → Monthly plan
   (or right on the onboarding screen) and they stay on your phone. */
const DEFAULT_PLAN = [
  { id: 'plan-salary', kind: 'income', name: 'Salary', categoryId: 'salary', amount: 5000000 },
  { id: 'plan-rent', kind: 'expense', name: 'Rent', categoryId: 'rent', amount: 1500000 },
  { id: 'plan-emi', kind: 'expense', name: 'EMI', categoryId: 'emi', amount: 600000 },
  { id: 'plan-sip', kind: 'expense', name: 'SIP', categoryId: 'sip', amount: 400000 }
];
/* Category budgets seeded with the plan (paise) and the total budget = sum of them */
const DEFAULT_BUDGETS = { 'other-spends': 1000000, rent: 1500000, emi: 600000, sip: 400000 };
const DEFAULT_MONTHLY_BUDGET = 3500000;
const DEFAULT_SETTINGS = { onboarded: false, monthlyBudget: DEFAULT_MONTHLY_BUDGET, installDismissed: false };
const FLEX_CAT_ID = 'other-spends';

function catById(id) { return S.cats.find(c => c.id === id); }
function catName(t) { return catById(t.categoryId)?.name || 'Other'; }
function fallbackCat(type = 'expense') { return catById(type === 'income' ? 'other-in' : 'other') || { name: 'Other', emoji: '✨', color: '#8B9299' }; }

/* ---------- IndexedDB ---------- */
const DB_NAME = 'paisa-db';
const DB_VER = 2;
let _dbPromise = null;

function openDB() {
  if (_dbPromise) return _dbPromise;
  _dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('tx')) {
        const st = db.createObjectStore('tx', { keyPath: 'id' });
        st.createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('cats')) db.createObjectStore('cats', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('plan')) db.createObjectStore('plan', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('planMonth')) db.createObjectStore('planMonth', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _dbPromise;
}
function storeOf(db, name, mode) { return db.transaction(name, mode).objectStore(name); }

async function idbGetAll(store) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = storeOf(db, store, 'readonly').getAll();
    r.onsuccess = () => res(r.result || []);
    r.onerror = () => rej(r.error);
  });
}
async function idbGet(store, key) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = storeOf(db, store, 'readonly').get(key);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function dbPut(store, val) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = storeOf(db, store, 'readwrite').put(val);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
}
async function dbDel(store, key) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = storeOf(db, store, 'readwrite').delete(key);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
}
async function clearStore(store) {
  const db = await openDB();
  return new Promise((res, rej) => {
    const r = storeOf(db, store, 'readwrite').clear();
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
}

/* ---------- state ---------- */
const S = {
  cats: [],
  tx: [],
  plan: [],
  planMonth: [],
  settings: { ...DEFAULT_SETTINGS },
  screen: 'home',
  viewMonth: ymNow(),
  seenYm: ymNow(),
  historyQuery: '',
  txDraft: null,
  budgetDraft: null,
  catDraft: null,
  planDraft: null,
  billDraft: null,
  confirmCb: null,
  scrollTops: {},
  storageOk: true
};

async function saveSettings() {
  try { await dbPut('meta', { key: 'settings', value: S.settings }); } catch (e) { /* memory only */ }
}
function persist() {
  try { navigator.storage?.persist?.(); } catch (e) { /* ignore */ }
}

async function ensureSeed() {
  const cats = await idbGetAll('cats');
  if (!cats.length) {
    let i = 0;
    for (const c of DEFAULT_CATS) await dbPut('cats', { ...c, budget: DEFAULT_BUDGETS[c.id] || 0, builtin: true, order: i++ });
  } else {
    await ensurePlanCategories();
  }
  const plans = await idbGetAll('plan');
  if (!plans.length) {
    let i = 0;
    for (const p of DEFAULT_PLAN) await dbPut('plan', { ...p, order: i++ });
  }
  const meta = await idbGet('meta', 'settings');
  if (!meta) {
    await dbPut('meta', { key: 'settings', value: { ...DEFAULT_SETTINGS } });
  }
}

/* Make sure categories used by the starter plan exist (also migrates older data) */
async function ensurePlanCategories() {
  const cats = await idbGetAll('cats');
  const have = new Set(cats.map(c => c.id));
  const wanted = new Set([FLEX_CAT_ID, ...DEFAULT_PLAN.map(p => p.categoryId)]);
  let maxOrder = Math.max(-1, ...cats.map(c => (typeof c.order === 'number' ? c.order : -1)));
  for (const c of DEFAULT_CATS) {
    if (wanted.has(c.id) && !have.has(c.id)) {
      await dbPut('cats', { ...c, budget: DEFAULT_BUDGETS[c.id] || 0, builtin: true, order: ++maxOrder });
    }
  }
}

/* Give older/seeded categories a stable display order and keep S.cats sorted */
async function ensureCatOrder() {
  let dirty = false;
  let next = Math.max(0, ...S.cats.map(c => (typeof c.order === 'number' ? c.order : 0))) + 1;
  for (const c of S.cats) {
    if (typeof c.order !== 'number') {
      const di = DEFAULT_CATS.findIndex(d => d.id === c.id);
      c.order = di >= 0 ? di : next++;
      dirty = true;
    }
  }
  if (dirty) {
    for (const c of S.cats) await dbPut('cats', c);
  }
  S.cats.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

/* ---------- aggregation ---------- */
function sortTx(list) {
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
}
function sumTx(list) {
  let exp = 0, inc = 0;
  for (const t of list) {
    if (t.type === 'income') inc += t.amount;
    else exp += t.amount;
  }
  return { exp, inc };
}
function monthList(ym) { return S.tx.filter(t => t.date.slice(0, 7) === ym); }
function expenseByCategory(list) {
  const map = new Map();
  for (const t of list) {
    if (t.type !== 'expense') continue;
    map.set(t.categoryId, (map.get(t.categoryId) || 0) + t.amount);
  }
  return [...map.entries()]
    .map(([id, amount]) => ({ cat: catById(id) || fallbackCat(), amount }))
    .sort((a, b) => b.amount - a.amount);
}
function maxMonth() {
  let m = ymNow();
  for (const t of S.tx) {
    const tm = t.date.slice(0, 7);
    if (tm > m) m = tm;
  }
  return m;
}

/* ---------- monthly plan helpers ---------- */
function planById(id) { return S.plan.find(p => p.id === id); }
function planCat(p) {
  return catById(p.categoryId) || fallbackCat(p.kind === 'income' ? 'income' : 'expense');
}
function sortPlan(items) {
  return [...items].sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name)));
}
function monthPlan(ym) {
  return sortPlan(S.planMonth.filter(r => r.ym === ym));
}
function pendingBills(ym) {
  const list = monthPlan(ym).filter(r => r.kind === 'expense' && r.status === 'pending');
  return { list, total: list.reduce((s, r) => s + r.amount, 0) };
}
function shortDate(iso) {
  return parseISO(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function planTxNote(name, cat) {
  return cat && name && name !== cat.name ? name : '';
}
function buildIncomeTx(occ) {
  const c = catById(occ.categoryId) || fallbackCat('income');
  return {
    id: uid(), type: 'income', amount: occ.amount, categoryId: c.id,
    note: planTxNote(occ.name, c), date: `${occ.ym}-01`, createdAt: Date.now(), updatedAt: Date.now()
  };
}
function buildBillTx(occ, amount, date) {
  const c = catById(occ.categoryId) || fallbackCat('expense');
  return {
    id: uid(), type: 'expense', amount, categoryId: c.id,
    note: planTxNote(occ.name, c), date, createdAt: Date.now(), updatedAt: Date.now()
  };
}

/* Create any missing plan entries for a month. Income plans auto-add an income
   transaction; expense plans appear as pending bills until marked paid. */
async function ensurePlanMonth(ym) {
  const have = new Set(S.planMonth.filter(o => o.ym === ym).map(o => o.planId));
  let changed = false;
  for (const tpl of sortPlan(S.plan)) {
    if (have.has(tpl.id)) continue;
    const occ = {
      id: `${ym}:${tpl.id}`, ym, planId: tpl.id, kind: tpl.kind,
      name: tpl.name, categoryId: tpl.categoryId, amount: tpl.amount,
      order: tpl.order || 0, status: tpl.kind === 'income' ? 'added' : 'pending',
      txId: null, paidDate: null, paidAt: null
    };
    if (tpl.kind === 'income') {
      const tx = buildIncomeTx(occ);
      await dbPut('tx', tx);
      S.tx.push(tx);
      occ.txId = tx.id;
    }
    await dbPut('planMonth', occ);
    S.planMonth.push(occ);
    changed = true;
  }
  return changed;
}

/* Every expense in a fixed-bill category counts as a bill, not as Other spends */
function planExpenseCatIds(ym) {
  const ids = new Set();
  for (const p of S.plan) if (p.kind === 'expense') ids.add(p.categoryId);
  for (const o of S.planMonth) if (o.ym === ym && o.kind === 'expense') ids.add(o.categoryId);
  return ids;
}
function flexSpent(ym) {
  const ids = planExpenseCatIds(ym);
  let sum = 0;
  for (const t of S.tx) {
    if (t.type === 'expense' && t.date.slice(0, 7) === ym && !ids.has(t.categoryId)) sum += t.amount;
  }
  return sum;
}
function isPlanBillCategory(catId) {
  return S.plan.some(p => p.kind === 'expense' && p.categoryId === catId);
}
function hasOnlyPlanTx() {
  if (S.tx.some(t => !S.planMonth.some(o => o.txId === t.id))) return false;
  return !S.planMonth.some(o => o.kind === 'expense' && o.status !== 'pending');
}

/* ---------- shell / navigation ---------- */
function showApp() {
  $('#onboarding').hidden = true;
  $('#shell').hidden = false;
  render();
}

function switchScreen(name) {
  if (S.screen === name) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  S.scrollTops[S.screen] = window.scrollY;
  S.screen = name;
  render();
}

function updateTabbar() {
  document.body.dataset.screen = S.screen;
  $$('.tab').forEach(tab => {
    const active = tab.dataset.tab === S.screen;
    tab.classList.toggle('active', active);
    if (active) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  });
}

function render() {
  S.scrollTops[S.screen] = window.scrollY;
  updateTabbar();
  $$('.screen').forEach(sec => { sec.hidden = sec.dataset.screen !== S.screen; });
  if (S.viewMonth > maxMonth()) S.viewMonth = maxMonth();
  const sec = $(`.screen[data-screen="${S.screen}"]`);
  if (!sec) return;
  if (S.screen === 'home') renderHome(sec);
  else if (S.screen === 'history') renderHistory(sec);
  else if (S.screen === 'budgets') renderBudgets(sec);
  else if (S.screen === 'settings') renderSettings(sec);
  const y = S.scrollTops[S.screen] || 0;
  requestAnimationFrame(() => window.scrollTo(0, y));
}

function shiftMonth(delta) {
  const next = addMonths(S.viewMonth, delta);
  if (delta > 0 && next > maxMonth()) return;
  S.viewMonth = next;
  render();
}

/* ---------- topbar ---------- */
const chevL = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m14.5 6-6 6 6 6"/></svg>';
const chevR = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9.5 6 6 6-6 6"/></svg>';
const chevRSmall = '<svg class="chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9.5 6 6 6-6 6"/></svg>';
const xSmall = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>';
const shareSVG = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 6.5 12 3l4 3.5"/><path d="M6 10H4.8A1.8 1.8 0 0 0 3 11.8v7.4A1.8 1.8 0 0 0 4.8 21h14.4a1.8 1.8 0 0 0 1.8-1.8v-7.4A1.8 1.8 0 0 0 19.2 10H18"/></svg>';

function topbarHTML({ title, monthNav = true }) {
  const atMax = S.viewMonth >= maxMonth();
  return `<header class="topbar"><div class="topbar-inner">
    ${title}
    ${monthNav ? `<div class="month-nav">
      <button type="button" class="mn-btn" data-action="prev-month" aria-label="Previous month">${chevL}</button>
      <span class="month-label">${monthShort(S.viewMonth)}</span>
      <button type="button" class="mn-btn" data-action="next-month" aria-label="Next month" ${atMax ? 'disabled' : ''}>${chevR}</button>
    </div>` : ''}
  </div></header>`;
}

function installBannerHTML() {
  return `<div class="install-banner">
    <span class="ib-icon">${shareSVG}</span>
    <div class="ib-text"><strong>Install Paisa</strong><p>In Safari, tap Share, then “Add to Home Screen”.</p></div>
    <button type="button" class="ib-close" data-action="dismiss-install" aria-label="Dismiss">${xSmall}</button>
  </div>`;
}

/* ---------- toast ---------- */
let toastTimer = null;
function toast(msg, actionLabel, actionFn) {
  const t = $('#toast');
  $('#toastMsg').textContent = msg;
  const btn = $('#toastAction');
  if (actionLabel) {
    btn.hidden = false;
    btn.textContent = actionLabel;
    btn.onclick = () => { hideToast(); actionFn?.(); };
  } else {
    btn.hidden = true;
    btn.onclick = null;
  }
  t.hidden = false;
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 3200);
}
function hideToast() {
  const t = $('#toast');
  t.classList.remove('show');
  setTimeout(() => { if (!t.classList.contains('show')) t.hidden = true; }, 260);
}

/* ---------- service worker ---------- */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)) return;
  const start = () => navigator.serviceWorker.register('./sw.js').catch(() => {});
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
