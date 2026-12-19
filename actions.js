'use strict';

/* ============================================================
   Paisa — Part 3: sheets, actions, data, startup
   ============================================================ */

/* ================= SHEETS ================= */
let activeSheet = null;

function openSheet(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (activeSheet) closeSheet(true);
  hideToast();
  el.hidden = false;
  void el.offsetHeight;
  el.classList.add('open');
  const scrim = $('#scrim');
  scrim.hidden = false;
  void scrim.offsetHeight;
  scrim.classList.add('show');
  document.documentElement.classList.add('sheet-open');
  activeSheet = el;
}

function closeSheet(instant = false) {
  const el = activeSheet;
  if (!el) return;
  activeSheet = null;
  el.classList.remove('open');
  el.style.transform = '';
  el.style.transition = '';
  const scrim = $('#scrim');
  scrim.classList.remove('show');
  document.documentElement.classList.remove('sheet-open');
  const finish = () => {
    el.hidden = true;
    if (!activeSheet) scrim.hidden = true;
  };
  if (instant) finish();
  else setTimeout(finish, 420);
}

function setupSheetDrag() {
  $$('.sheet').forEach(sheet => {
    const grab = sheet.querySelector('[data-drag]');
    if (!grab) return;
    let dragging = false, startY = 0, dy = 0, lastT = 0, lastY = 0, v = 0;
    grab.addEventListener('pointerdown', e => {
      if (!sheet.classList.contains('open')) return;
      dragging = true; startY = e.clientY; dy = 0; lastY = e.clientY; lastT = performance.now(); v = 0;
      sheet.style.transition = 'none';
      try { grab.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      e.preventDefault();
    });
    grab.addEventListener('pointermove', e => {
      if (!dragging) return;
      const now = performance.now();
      const dt = now - lastT;
      if (dt > 0) v = (e.clientY - lastY) / dt;
      lastY = e.clientY; lastT = now;
      dy = Math.max(0, e.clientY - startY);
      sheet.style.transform = `translateY(${dy}px)`;
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      sheet.style.transition = '';
      sheet.style.transform = '';
      if (dy > 130 || (dy > 12 && v > 0.55)) closeSheet();
    };
    grab.addEventListener('pointerup', end);
    grab.addEventListener('pointercancel', end);
  });
}

/* ================= TRANSACTION SHEET ================= */
function openTxSheet(tx = null) {
  const type = tx?.type || 'expense';
  const first = S.cats.find(c => c.type === type) || fallbackCat(type);
  const amt = tx ? tx.amount / 100 : 0;
  S.txDraft = {
    id: tx?.id || null,
    type,
    amountStr: tx ? (Number.isInteger(amt) ? String(amt) : amt.toFixed(2)) : '',
    categoryId: tx?.categoryId || first.id,
    date: tx?.date || todayISO(),
    note: tx?.note || '',
    createdAt: tx?.createdAt || Date.now()
  };
  $('#txDate').value = S.txDraft.date;
  $('#txNote').value = S.txDraft.note;
  $('#txDelete').hidden = !tx;
  renderTxSheet();
  openSheet('sheet-tx');
  requestAnimationFrame(() => {
    const sel = $('#txCats .cat-chip.selected');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
}

function renderTxSheet() {
  const d = S.txDraft;
  if (!d) return;
  $$('.seg-btn[data-action="tx-type"]').forEach(b => b.classList.toggle('active', b.dataset.type === d.type));
  const cats = S.cats.filter(c => c.type === d.type);
  $('#txCats').innerHTML = cats.map(c => `<button type="button" class="cat-chip ${c.id === d.categoryId ? 'selected' : ''}" data-action="pick-cat" data-id="${c.id}" style="--c:${c.color}" role="option" aria-selected="${c.id === d.categoryId}">
    <span class="cat-emoji">${c.emoji}</span><span class="cat-name">${esc(c.name)}</span>
  </button>`).join('');
  $('#txSave').textContent = d.id ? 'Save changes' : (d.type === 'income' ? 'Save income' : 'Save expense');
  updateAmountUI();
}

function updateAmountUI() {
  const d = S.txDraft;
  if (!d) return;
  const amt = parsePaise(d.amountStr);
  $('#txAmount').textContent = groupAmountStr(d.amountStr);
  $('.amount-row').classList.toggle('zero', amt === 0);
  $('#txSave').disabled = amt === 0;
}

function keyPress(k) {
  const d = S.txDraft;
  if (!d) return;
  let s = d.amountStr;
  if (k === 'back') {
    s = s.slice(0, -1);
  } else if (k === '.') {
    if (!s.includes('.')) s = (s || '0') + '.';
  } else {
    const [intPart = '', decPart = ''] = s.split('.');
    if (s.includes('.')) {
      if (decPart.length >= 2) return;
    } else {
      const digits = intPart.replace(/^0+(?=\d)/, '');
      if (digits.length >= 9) return;
    }
    s = s === '0' ? k : s + k;
  }
  d.amountStr = s;
  updateAmountUI();
}

function syncTxFields() {
  const d = S.txDraft;
  if (!d) return;
  const note = $('#txNote');
  const date = $('#txDate');
  if (note) d.note = note.value;
  if (date && date.value) d.date = date.value;
}

function setTxType(type) {
  syncTxFields();
  const d = S.txDraft;
  if (!d || d.type === type) return;
  d.type = type;
  if (!S.cats.some(c => c.id === d.categoryId && c.type === type)) {
    d.categoryId = (S.cats.find(c => c.type === type) || fallbackCat(type)).id;
  }
  renderTxSheet();
  requestAnimationFrame(() => {
    const sel = $('#txCats .cat-chip.selected');
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
  });
}

function pickCat(id) {
  const d = S.txDraft;
  if (!d) return;
  d.categoryId = id;
  $$('#txCats .cat-chip').forEach(el => {
    const on = el.dataset.id === id;
    el.classList.toggle('selected', on);
    el.setAttribute('aria-selected', String(on));
  });
}

async function saveTx() {
  const d = S.txDraft;
  if (!d) return;
  syncTxFields();
  const amount = parsePaise(d.amountStr);
  if (amount <= 0) return;
  const tx = {
    id: d.id || uid(),
    type: d.type,
    amount,
    categoryId: d.categoryId,
    note: (d.note || '').trim().slice(0, 80),
    date: d.date || todayISO(),
    createdAt: d.createdAt || Date.now(),
    updatedAt: Date.now()
  };
  try {
    await dbPut('tx', tx);
  } catch (err) {
    toast('Could not save — storage unavailable');
    return;
  }
  persist();
  const i = S.tx.findIndex(t => t.id === tx.id);
  if (i >= 0) S.tx[i] = tx; else S.tx.push(tx);
  /* If a plan-linked entry switches type, unlink it from its plan row */
  for (const o of S.planMonth) {
    if (o.txId !== tx.id) continue;
    if (o.kind === 'income' && tx.type !== 'income') {
      o.status = 'removed'; o.txId = null;
      await dbPut('planMonth', o);
    } else if (o.kind === 'expense' && tx.type !== 'expense') {
      o.status = 'pending'; o.txId = null; o.paidDate = null; o.paidAt = null;
      await dbPut('planMonth', o);
    }
  }
  const wasEdit = !!d.id;
  S.txDraft = null;
  closeSheet();
  render();
  toast(wasEdit ? 'Changes saved' : (tx.type === 'income' ? 'Income saved' : 'Expense saved'));
}

async function deleteTx() {
  const d = S.txDraft;
  if (!d?.id) return;
  const tx = S.tx.find(t => t.id === d.id);
  if (!tx) return;
  await dbDel('tx', tx.id);
  S.tx = S.tx.filter(t => t.id !== tx.id);
  /* Unlink from the monthly plan (bill goes back to pending, income goes back to removed) */
  const linked = S.planMonth.find(o => o.txId === tx.id);
  let prevOcc = null;
  if (linked) {
    prevOcc = { ...linked };
    if (linked.kind === 'income') {
      linked.status = 'removed'; linked.txId = null;
    } else {
      linked.status = 'pending'; linked.txId = null; linked.paidDate = null; linked.paidAt = null;
    }
    await dbPut('planMonth', linked);
  }
  S.txDraft = null;
  closeSheet();
  render();
  toast('Transaction deleted', 'Undo', async () => {
    await dbPut('tx', tx);
    S.tx.push(tx);
    if (prevOcc) {
      const cur = S.planMonth.find(o => o.id === prevOcc.id);
      if (cur) Object.assign(cur, prevOcc);
      await dbPut('planMonth', prevOcc);
    }
    render();
    toast('Restored');
  });
}

/* ================= BUDGET SHEET ================= */
async function adjustMonthlyBudget(delta) {
  if (!delta) return;
  if ((S.settings.monthlyBudget || 0) > 0) {
    S.settings.monthlyBudget = Math.max(0, S.settings.monthlyBudget + delta);
    await saveSettings();
  }
}

function openBudgetSheet(kind, catId) {
  const cat = kind === 'category' ? catById(catId) : null;
  if (kind === 'category' && !cat) return;
  const cur = kind === 'total' ? (S.settings.monthlyBudget || 0) : (cat.budget || 0);
  S.budgetDraft = { kind, catId: catId || null };
  const prevYm = addMonths(S.viewMonth, -1);
  const prevList = monthList(prevYm);
  const isFlex = kind === 'category' && catId === FLEX_CAT_ID;
  const prevSpent = kind === 'total'
    ? sumTx(prevList).exp
    : isFlex
      ? flexSpent(prevYm)
      : prevList.reduce((s, t) => s + (t.type === 'expense' && t.categoryId === catId ? t.amount : 0), 0);
  const linkedTpls = kind === 'category'
    ? S.plan.filter(p => p.kind === 'expense' && p.categoryId === catId)
    : [];
  const linkedBill = linkedTpls.length > 0;
  const locked = linkedTpls.length > 1;

  $('#budgetTitle').textContent = kind === 'total' ? 'Monthly budget' : `${cat.emoji} ${cat.name}`;
  let hint;
  if (locked) {
    hint = `Applies to every month as the total of ${linkedTpls.length} bills in your monthly plan (${esc(linkedTpls.map(p => p.name).join(', '))}). Change their amounts in Settings → Monthly plan.`;
  } else if (isFlex) {
    hint = `Applies to every month and covers all spending outside your fixed bills. `;
    hint += prevSpent > 0
      ? `Last month you spent <strong>${fmt(prevSpent)}</strong> outside bills.`
      : `Log daily spends anywhere and they count against it.`;
  } else {
    const base = 'Applies to every month. ';
    hint = prevSpent > 0
      ? `${base}Last month you spent <strong>${fmt(prevSpent)}</strong>${kind === 'total' ? ' in total' : ' here'}.`
      : `${base}Set a limit to keep ${kind === 'total' ? 'your spending' : 'this category'} in check.`;
    if (linkedBill) hint += ' Tied to your plan bill — changes here update its monthly amount.';
  }
  $('#budgetHint').innerHTML = hint;
  const budgetInput = $('#budgetInput');
  budgetInput.disabled = locked;
  budgetInput.value = cur ? groupIndian(String(Math.round(cur / 100))) : '';
  $('#sheet-budget [data-action="save-budget"]').disabled = locked;
  $('#budgetRemove').hidden = !cur || linkedBill;
  openSheet('sheet-budget');
}

/* Keep a single plan bill in step when its category budget is edited.
   Categories shared by several bills are edited from Settings → Monthly plan instead. */
async function syncBudgetToPlanCategory(cat, amount) {
  const tpls = S.plan.filter(p => p.kind === 'expense' && p.categoryId === cat.id);
  if (tpls.length !== 1) return;
  const tpl = tpls[0];
  if (tpl.amount !== amount) {
    tpl.amount = amount;
    await dbPut('plan', tpl);
    await applyTemplateToCurrentMonth(tpl);
  }
}

async function saveBudget() {
  const digits = $('#budgetInput').value.replace(/\D/g, '').slice(0, 8);
  const amount = parseInt(digits || '0', 10) * 100;
  if (!amount) {
    toast('Enter an amount first');
    $('#budgetInput').focus();
    return;
  }
  const d = S.budgetDraft;
  if (!d) return;
  if (d.kind === 'total') {
    S.settings.monthlyBudget = amount;
    await saveSettings();
  } else {
    const c = catById(d.catId);
    if (!c) return;
    if (S.plan.filter(p => p.kind === 'expense' && p.categoryId === c.id).length > 1) {
      toast('Shared by several plan bills — edit them in Monthly plan');
      return;
    }
    const oldB = c.budget || 0;
    c.budget = amount;
    await dbPut('cats', c);
    const delta = amount - oldB;
    if (delta) await adjustMonthlyBudget(delta);
    await syncBudgetToPlanCategory(c, amount);
  }
  S.budgetDraft = null;
  closeSheet();
  render();
  toast('Budget saved');
}

async function removeBudget() {
  const d = S.budgetDraft;
  if (!d) return;
  if (d.kind === 'total') {
    S.settings.monthlyBudget = 0;
    await saveSettings();
  } else {
    const c = catById(d.catId);
    if (!c) return;
    if (isPlanBillCategory(c.id)) {
      toast('Tied to a plan bill — change it in Settings → Monthly plan');
      return;
    }
    const oldB = c.budget || 0;
    c.budget = 0;
    await dbPut('cats', c);
    if (oldB) await adjustMonthlyBudget(-oldB);
  }
  S.budgetDraft = null;
  closeSheet();
  render();
  toast('Budget removed');
}

/* ================= BILL SHEET ================= */
function defaultBillDate(ym) {
  const cur = ymNow();
  if (ym === cur) return todayISO();
  const dim = daysInMonth(ym);
  if (ym < cur) return `${ym}-${pad2(dim)}`;
  return `${ym}-01`;
}
function billDateBounds(ym) {
  const min = `${ym}-01`;
  const cur = ymNow();
  const max = ym > cur ? min : (ym === cur ? todayISO() : `${ym}-${pad2(daysInMonth(ym))}`);
  return { min, max };
}
function validBillDate(occ) {
  const { min, max } = billDateBounds(occ.ym);
  const v = $('#billDate').value;
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= min && v <= max ? v : defaultBillDate(occ.ym);
}

async function openBillSheet(occId) {
  const o = S.planMonth.find(x => x.id === occId);
  if (!o || o.kind !== 'expense') return;
  const tx = planOccTx(o);
  if (o.status === 'paid' && tx) { openTxSheet(tx); return; }
  if (o.status === 'paid') {
    o.status = 'pending'; o.txId = null; o.paidDate = null; o.paidAt = null;
    await dbPut('planMonth', o);
  }
  S.billDraft = { occId: o.id };
  const c = planCat(o);
  const skipped = o.status === 'skipped';
  const { min, max } = billDateBounds(o.ym);
  $('#billTitle').textContent = `${c.emoji} ${o.name}`;
  $('#billHint').innerHTML = skipped
    ? `Skipped for ${monthLong(o.ym)}. You can still mark it paid or restore it to your bills.`
    : `Planned <strong>${fmt(o.amount)}</strong> for ${monthLong(o.ym)}. Adjust the amount or date if it differed — it becomes an expense once you mark it paid.`;
  $('#billAmount').value = groupIndian(String(Math.round(o.amount / 100)));
  const dateEl = $('#billDate');
  dateEl.min = min;
  dateEl.max = max;
  dateEl.value = defaultBillDate(o.ym);
  $('#billSkipBtn').hidden = skipped;
  $('#billRestoreBtn').hidden = !skipped;
  openSheet('sheet-bill');
}

async function saveBillPaid() {
  const d = S.billDraft;
  if (!d) return;
  const occ = S.planMonth.find(o => o.id === d.occId);
  if (!occ) return;
  const digits = $('#billAmount').value.replace(/\D/g, '').slice(0, 8);
  const amount = parseInt(digits || '0', 10) * 100;
  if (!amount) {
    toast('Enter the amount you paid');
    $('#billAmount').focus();
    return;
  }
  const date = validBillDate(occ);
  const prevStatus = occ.status === 'skipped' ? 'skipped' : 'pending';
  const tx = buildBillTx(occ, amount, date);
  try {
    await dbPut('tx', tx);
    occ.status = 'paid'; occ.txId = tx.id; occ.paidDate = date; occ.paidAt = Date.now();
    await dbPut('planMonth', occ);
  } catch (err) {
    toast('Could not save — storage unavailable');
    return;
  }
  persist();
  S.tx.push(tx);
  S.billDraft = null;
  closeSheet();
  render();
  toast(`${occ.name} marked paid`, 'Undo', async () => {
    const cur = S.planMonth.find(o => o.id === occ.id);
    await dbDel('tx', tx.id);
    S.tx = S.tx.filter(t => t.id !== tx.id);
    if (cur) {
      cur.status = prevStatus; cur.txId = null; cur.paidDate = null; cur.paidAt = null;
      await dbPut('planMonth', cur);
    }
    render();
    toast('Payment undone');
  });
}

async function skipBill() {
  const d = S.billDraft;
  if (!d) return;
  const occ = S.planMonth.find(o => o.id === d.occId);
  if (!occ) return;
  occ.status = 'skipped'; occ.txId = null; occ.paidDate = null; occ.paidAt = null;
  await dbPut('planMonth', occ);
  S.billDraft = null;
  closeSheet();
  render();
  toast(`${occ.name} skipped this month`, 'Undo', async () => {
    const cur = S.planMonth.find(o => o.id === occ.id);
    if (cur) { cur.status = 'pending'; await dbPut('planMonth', cur); }
    render();
    toast('Bill restored');
  });
}

async function restoreBill() {
  const d = S.billDraft;
  if (!d) return;
  const occ = S.planMonth.find(o => o.id === d.occId);
  if (!occ) return;
  occ.status = 'pending';
  await dbPut('planMonth', occ);
  S.billDraft = null;
  closeSheet();
  render();
  toast('Bill restored to pending');
}

async function planIncomeTap(occId) {
  const occ = S.planMonth.find(o => o.id === occId);
  if (!occ || occ.kind !== 'income') return;
  const tx = planOccTx(occ);
  if (occ.status === 'added' && tx) { openTxSheet(tx); return; }
  const newTx = buildIncomeTx(occ);
  try {
    await dbPut('tx', newTx);
  } catch (err) {
    toast('Could not save — storage unavailable');
    return;
  }
  persist();
  S.tx.push(newTx);
  occ.status = 'added'; occ.txId = newTx.id;
  await dbPut('planMonth', occ);
  render();
  toast(`${occ.name} added back to income`, 'Undo', async () => {
    const cur = S.planMonth.find(o => o.id === occ.id);
    await dbDel('tx', newTx.id);
    S.tx = S.tx.filter(t => t.id !== newTx.id);
    if (cur) { cur.status = 'removed'; cur.txId = null; await dbPut('planMonth', cur); }
    render();
    toast('Income removed');
  });
}

/* ================= PLAN ITEM SHEET ================= */
/* Push template edits into this month's entries (paid bills stay as paid) */
async function applyTemplateToCurrentMonth(tpl) {
  const ym = ymNow();
  const occs = S.planMonth.filter(o => o.ym === ym && o.planId === tpl.id);
  for (const occ of occs) {
    if (occ.kind === 'income') {
      const tx = occ.txId ? S.tx.find(t => t.id === occ.txId) : null;
      if (occ.status === 'added' && tx) {
        const c = catById(tpl.categoryId) || fallbackCat('income');
        tx.amount = tpl.amount;
        tx.categoryId = c.id;
        tx.note = planTxNote(tpl.name, c);
        tx.updatedAt = Date.now();
        await dbPut('tx', tx);
      }
      occ.name = tpl.name; occ.categoryId = tpl.categoryId; occ.amount = tpl.amount; occ.order = tpl.order || 0;
      await dbPut('planMonth', occ);
    } else if (occ.status === 'pending' || occ.status === 'skipped') {
      occ.name = tpl.name; occ.categoryId = tpl.categoryId; occ.amount = tpl.amount; occ.order = tpl.order || 0;
      await dbPut('planMonth', occ);
    }
  }
}

/* An expense category tied to plan bills carries a budget equal to their sum */
function plannedCategoryBudget(catId) {
  return S.plan.reduce((s, p) => s + (p.kind === 'expense' && p.categoryId === catId ? (p.amount || 0) : 0), 0);
}

async function syncPlanCategoryBudget(catId) {
  const cat = catById(catId);
  if (!cat || cat.type !== 'expense') return;
  const oldB = cat.budget || 0;
  const newB = plannedCategoryBudget(catId);
  if (oldB === newB) return;
  cat.budget = newB;
  await dbPut('cats', cat);
  await adjustMonthlyBudget(newB - oldB);
}

function renderPlanCats() {
  const d = S.planDraft;
  if (!d) return;
  const cats = S.cats.filter(c => c.type === d.kind);
  if (!cats.some(c => c.id === d.categoryId)) d.categoryId = cats[0]?.id || fallbackCat(d.kind).id;
  $('#planCats').innerHTML = cats.map(c => `<button type="button" class="cat-chip ${c.id === d.categoryId ? 'selected' : ''}" data-action="pick-plan-cat" data-id="${c.id}" style="--c:${c.color}" role="option" aria-selected="${c.id === d.categoryId}">
    <span class="cat-emoji">${c.emoji}</span><span class="cat-name">${esc(c.name)}</span>
  </button>`).join('');
}

function scrollSelectedPlanCat() {
  const sel = $('#planCats .cat-chip.selected');
  if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function updatePlanKindUI() {
  const d = S.planDraft;
  if (!d) return;
  $$('.seg-btn[data-action="plan-kind"]').forEach(b => b.classList.toggle('active', b.dataset.type === d.kind));
  renderPlanCats();
  $('#planKindHint').textContent = d.kind === 'income'
    ? 'Added to your income automatically on the 1st of every month.'
    : 'Shown as a bill each month. It counts as spent only when you mark it paid.';
}

function openPlanSheet(id) {
  const existing = id ? planById(id) : null;
  if (existing) {
    S.planDraft = { ...existing, amountStr: paiseToStr(existing.amount) };
  } else {
    const firstExp = S.cats.find(c => c.type === 'expense');
    S.planDraft = {
      id: null, kind: 'expense', name: '', categoryId: firstExp?.id || 'other', amountStr: '',
      order: Math.max(-1, ...S.plan.map(p => p.order || 0)) + 1
    };
  }
  $('#planTitle').textContent = existing ? 'Edit plan item' : 'New plan item';
  $('#planTypeSeg').hidden = !!existing;
  $('#planName').value = S.planDraft.name || '';
  $('#planAmount').value = S.planDraft.amountStr ? groupIndian(String(Math.round(Number(S.planDraft.amountStr) || 0))) : '';
  $('#planDelete').hidden = !existing;
  updatePlanKindUI();
  openSheet('sheet-plan');
  requestAnimationFrame(scrollSelectedPlanCat);
}

function setPlanKind(type) {
  const d = S.planDraft;
  if (!d || d.id || d.kind === type) return;
  d.kind = type;
  d.categoryId = '';
  updatePlanKindUI();
  requestAnimationFrame(scrollSelectedPlanCat);
}

function pickPlanCat(id) {
  const d = S.planDraft;
  if (!d) return;
  const c = catById(id);
  if (!c || c.type !== d.kind) return;
  d.categoryId = id;
  $$('#planCats .cat-chip').forEach(el => {
    const on = el.dataset.id === id;
    el.classList.toggle('selected', on);
    el.setAttribute('aria-selected', String(on));
  });
}

async function savePlan() {
  const d = S.planDraft;
  if (!d) return;
  const name = $('#planName').value.trim().slice(0, 24);
  if (!name) {
    toast('Give this plan item a name');
    $('#planName').focus();
    return;
  }
  const digits = $('#planAmount').value.replace(/\D/g, '').slice(0, 8);
  const amount = parseInt(digits || '0', 10) * 100;
  if (!amount) {
    toast('Enter a monthly amount');
    $('#planAmount').focus();
    return;
  }
  const cat = catById(d.categoryId);
  const existing = d.id ? planById(d.id) : null;
  if (!existing && d.id) { S.planDraft = null; closeSheet(); render(); return; }
  const kind = existing ? existing.kind : d.kind;
  if (!cat || cat.type !== kind) {
    toast('Pick a category for this plan item');
    return;
  }
  const tpl = {
    id: existing ? existing.id : uid(),
    kind, name, categoryId: cat.id, amount,
    order: existing ? (existing.order || 0) : Math.max(-1, ...S.plan.map(p => p.order || 0)) + 1
  };
  try {
    await dbPut('plan', tpl);
  } catch (err) {
    toast('Could not save — storage unavailable');
    return;
  }
  const affected = new Set();
  if (existing) {
    S.plan = S.plan.map(p => p.id === tpl.id ? tpl : p);
    await applyTemplateToCurrentMonth(tpl);
    if (tpl.kind === 'expense') {
      affected.add(tpl.categoryId);
      if (existing.categoryId !== tpl.categoryId) affected.add(existing.categoryId);
    }
  } else {
    S.plan.push(tpl);
    if (tpl.kind === 'expense') affected.add(tpl.categoryId);
    await ensurePlanMonth(ymNow());
  }
  for (const cid of affected) await syncPlanCategoryBudget(cid);
  S.planDraft = null;
  closeSheet();
  render();
  toast(existing ? 'Plan updated' : 'Added to your monthly plan');
}

function deletePlan() {
  const d = S.planDraft;
  if (!d?.id) return;
  const tpl = planById(d.id);
  if (!tpl) return;
  askConfirm(
    `Remove “${tpl.name}” from your plan?`,
    tpl.kind === 'income'
      ? "This month's auto-added income entry will be removed and future months won't include it. Past months are not changed."
      : "It will be removed from this month's plan and future months. Any payment already marked this month stays in History.",
    'Remove from plan',
    async () => {
      const ym = ymNow();
      for (const occ of S.planMonth.filter(o => o.planId === tpl.id && o.ym === ym)) {
        if (occ.kind === 'income' && occ.txId) {
          await dbDel('tx', occ.txId);
          S.tx = S.tx.filter(t => t.id !== occ.txId);
        }
        /* Paid bills keep their transaction in History; the plan row itself is removed */
        await dbDel('planMonth', occ.id);
        S.planMonth = S.planMonth.filter(o => o.id !== occ.id);
      }
      await dbDel('plan', tpl.id);
      S.plan = S.plan.filter(p => p.id !== tpl.id);
      if (tpl.kind === 'expense') await syncPlanCategoryBudget(tpl.categoryId);
      S.planDraft = null;
      render();
      toast(`“${tpl.name}” removed from plan`);
    }
  );
}

/* ================= CATEGORY SHEET ================= */
function openCatSheet(id) {
  const existing = id ? catById(id) : null;
  S.catDraft = existing
    ? { ...existing }
    : { id: null, name: '', emoji: '✨', color: COLORS[Math.floor(Math.random() * COLORS.length)], type: 'expense', builtin: false, budget: 0 };
  $('#catTitle').textContent = existing ? 'Edit category' : 'New category';
  $('#catName').value = S.catDraft.name;
  $('#catTypeSeg').hidden = !!existing;
  updateCatTypeUI();
  renderEmojiGrid();
  renderColorGrid();
  $('#catDelete').hidden = !existing || existing.builtin;
  openSheet('sheet-cat');
}

function updateCatTypeUI() {
  if (!S.catDraft) return;
  $$('.seg-btn[data-action="cat-type"]').forEach(b => b.classList.toggle('active', b.dataset.type === S.catDraft.type));
}

function renderEmojiGrid() {
  $('#catEmojis').innerHTML = EMOJIS.map(e => `<button type="button" class="emoji-cell ${e === S.catDraft.emoji ? 'selected' : ''}" data-action="pick-emoji" data-emoji="${e}" aria-label="Icon ${e}">${e}</button>`).join('');
}
function renderColorGrid() {
  $('#catColors').innerHTML = COLORS.map(c => `<button type="button" class="color-cell ${c === S.catDraft.color ? 'selected' : ''}" data-action="pick-color" data-color="${c}" style="--c:${c}" aria-label="Color ${c}"></button>`).join('');
}
function pickEmoji(e) {
  if (!S.catDraft) return;
  S.catDraft.emoji = e;
  $$('#catEmojis .emoji-cell').forEach(el => el.classList.toggle('selected', el.dataset.emoji === e));
}
function pickColor(c) {
  if (!S.catDraft) return;
  S.catDraft.color = c;
  $$('#catColors .color-cell').forEach(el => el.classList.toggle('selected', el.dataset.color === c));
}
function setCatTypeDraft(type) {
  if (!S.catDraft || S.catDraft.id) return;
  S.catDraft.type = type;
  updateCatTypeUI();
}

async function saveCat() {
  const d = S.catDraft;
  if (!d) return;
  const name = $('#catName').value.trim().slice(0, 24);
  if (!name) {
    toast('Give the category a name');
    $('#catName').focus();
    return;
  }
  const cat = {
    id: d.id || uid(),
    name,
    emoji: d.emoji || '✨',
    color: d.color || '#8B9299',
    type: d.type === 'income' ? 'income' : 'expense',
    budget: d.budget || 0,
    builtin: !!d.builtin,
    order: typeof d.order === 'number' ? d.order : Math.max(0, ...S.cats.map(c => c.order || 0)) + 1
  };
  await dbPut('cats', cat);
  if (d.id) S.cats = S.cats.map(c => c.id === cat.id ? cat : c);
  else S.cats.push(cat);
  S.cats.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  S.catDraft = null;
  closeSheet();
  render();
  toast(d.id ? 'Category updated' : 'Category added');
}

function deleteCat() {
  const d = S.catDraft;
  if (!d?.id || d.builtin) return;
  const fallbackId = d.type === 'income' ? 'other-in' : 'other';
  const other = catById(fallbackId);
  askConfirm(
    'Delete this category?',
    `“${d.name}” will be removed and its transactions will move to “${other?.name || 'Other'}”.`,
    'Delete category',
    async () => {
      for (const t of S.tx.filter(t => t.categoryId === d.id)) {
        t.categoryId = fallbackId;
        await dbPut('tx', t);
      }
      for (const p of S.plan.filter(p => p.categoryId === d.id)) {
        p.categoryId = fallbackId;
        await dbPut('plan', p);
      }
      for (const o of S.planMonth.filter(o => o.categoryId === d.id)) {
        o.categoryId = fallbackId;
        await dbPut('planMonth', o);
      }
      await dbDel('cats', d.id);
      S.cats = S.cats.filter(c => c.id !== d.id);
      render();
      toast('Category deleted');
    }
  );
}

/* ================= CONFIRM SHEET ================= */
function askConfirm(title, msg, btnLabel, cb) {
  $('#confirmTitle').textContent = title;
  $('#confirmMsg').textContent = msg;
  const btn = $('#confirmBtn');
  btn.textContent = btnLabel;
  S.confirmCb = cb;
  openSheet('sheet-confirm');
}
async function runConfirm() {
  const cb = S.confirmCb;
  S.confirmCb = null;
  closeSheet();
  if (cb) await cb();
}

/* ================= DATA: EXPORT / IMPORT / RESET / DEMO ================= */
function exportData() {
  const data = {
    app: 'paisa',
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: S.settings,
    categories: S.cats,
    transactions: S.tx,
    plan: S.plan,
    planMonth: S.planMonth
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `paisa-backup-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
  toast('Backup exported');
}

function normalizeCat(c) {
  return {
    id: String(c.id || uid()),
    name: String(c.name || 'Category').slice(0, 24),
    emoji: String(c.emoji || '✨').slice(0, 8),
    color: /^#[0-9a-fA-F]{3,8}$/.test(String(c.color || '')) ? c.color : '#8B9299',
    type: c.type === 'income' ? 'income' : 'expense',
    budget: Math.max(0, Math.round(Number(c.budget) || 0)),
    builtin: !!c.builtin,
    ...(Number.isFinite(Number(c.order)) ? { order: Number(c.order) } : {})
  };
}
function normalizeTx(t) {
  const type = t.type === 'income' ? 'income' : 'expense';
  return {
    id: String(t.id || uid()),
    type,
    amount: Math.max(0, Math.round(Number(t.amount) || 0)),
    categoryId: String(t.categoryId || (type === 'income' ? 'other-in' : 'other')),
    note: String(t.note || '').slice(0, 80),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(t.date || '')) ? t.date : todayISO(),
    createdAt: Number(t.createdAt) || Date.now(),
    updatedAt: Date.now()
  };
}

function normalizePlan(p) {
  const kind = p.kind === 'income' ? 'income' : 'expense';
  return {
    id: String(p.id || uid()),
    kind,
    name: String(p.name || 'Plan item').slice(0, 24),
    categoryId: String(p.categoryId || (kind === 'income' ? 'salary' : 'other')),
    amount: Math.max(0, Math.round(Number(p.amount) || 0)),
    order: Number.isFinite(Number(p.order)) ? Number(p.order) : 0
  };
}
function normalizePlanOcc(o) {
  const kind = o.kind === 'income' ? 'income' : 'expense';
  const ym = /^\d{4}-\d{2}$/.test(String(o.ym || '')) ? String(o.ym) : ymNow();
  const status = kind === 'income'
    ? (o.status === 'removed' ? 'removed' : 'added')
    : (o.status === 'paid' || o.status === 'skipped' ? o.status : 'pending');
  return {
    id: String(o.id || `${ym}:${o.planId || uid()}`),
    ym,
    planId: String(o.planId || ''),
    kind,
    name: String(o.name || 'Plan item').slice(0, 24),
    categoryId: String(o.categoryId || (kind === 'income' ? 'salary' : 'other')),
    amount: Math.max(0, Math.round(Number(o.amount) || 0)),
    order: Number.isFinite(Number(o.order)) ? Number(o.order) : 0,
    status,
    txId: o.txId ? String(o.txId) : null,
    paidDate: /^\d{4}-\d{2}-\d{2}$/.test(String(o.paidDate || '')) ? String(o.paidDate) : null,
    paidAt: Number(o.paidAt) || null
  };
}

async function applyImport(data) {
  for (const s of ['tx', 'cats', 'meta', 'plan', 'planMonth']) await clearStore(s);
  const settings = Object.assign({ ...DEFAULT_SETTINGS, onboarded: true }, typeof data.settings === 'object' && data.settings ? data.settings : {});
  settings.onboarded = true;
  settings.monthlyBudget = Math.max(0, Math.round(Number(settings.monthlyBudget) || 0));
  await dbPut('meta', { key: 'settings', value: settings });
  for (const raw of data.categories) await dbPut('cats', normalizeCat(raw));
  for (const raw of data.transactions) {
    const t = normalizeTx(raw);
    if (t.amount > 0) await dbPut('tx', t);
  }
  /* Older backups have no plan: seed the starter plan. Newer backups keep an empty plan empty. */
  const plans = Array.isArray(data.plan)
    ? data.plan.map(normalizePlan)
    : DEFAULT_PLAN.map((p, i) => ({ ...p, order: i }));
  for (const p of plans) await dbPut('plan', p);
  if (Array.isArray(data.planMonth)) {
    for (const raw of data.planMonth) await dbPut('planMonth', normalizePlanOcc(raw));
  }
  for (const id of ['other', 'other-in']) {
    if (!(await idbGet('cats', id))) {
      const def = DEFAULT_CATS.find(c => c.id === id);
      await dbPut('cats', { ...def, budget: 0, builtin: true, order: 100 + DEFAULT_CATS.indexOf(def) });
    }
  }
  await ensurePlanCategories();
  S.settings = settings;
  S.cats = await idbGetAll('cats');
  await ensureCatOrder();
  S.tx = await idbGetAll('tx');
  S.plan = await idbGetAll('plan');
  S.planMonth = await idbGetAll('planMonth');

  /* Repair references that point at categories or transactions missing from the backup */
  for (const p of S.plan) {
    const c = S.cats.find(c => c.id === p.categoryId);
    if (!c || c.type !== p.kind) {
      p.categoryId = p.kind === 'income' ? 'salary' : 'other';
      await dbPut('plan', p);
    }
  }
  for (const o of S.planMonth) {
    const c = S.cats.find(c => c.id === o.categoryId);
    if (!c || c.type !== o.kind) {
      o.categoryId = o.kind === 'income' ? 'salary' : 'other';
      await dbPut('planMonth', o);
    }
    if (o.txId && !S.tx.some(t => t.id === o.txId)) {
      if (o.kind === 'expense' && o.status === 'paid') {
        o.status = 'pending'; o.txId = null; o.paidDate = null; o.paidAt = null;
      } else if (o.kind === 'income' && o.status === 'added') {
        o.status = 'removed'; o.txId = null;
      }
      await dbPut('planMonth', o);
    }
  }
  await ensurePlanMonth(ymNow());
  S.viewMonth = ymNow();
  S.seenYm = ymNow();
  S.historyQuery = '';
  render();
}

function handleImportFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      if (!data || !Array.isArray(data.transactions) || !Array.isArray(data.categories)) throw new Error('bad');
      const when = data.exportedAt
        ? new Date(data.exportedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
        : 'an earlier date';
      askConfirm(
        'Replace all data?',
        `This replaces your current ledger with the backup (${data.transactions.length} transactions, exported ${when}).`,
        'Replace data',
        async () => {
          await applyImport(data);
          toast('Backup restored');
        }
      );
    } catch (err) {
      toast('That file is not a Paisa backup');
    }
  };
  reader.onerror = () => toast('Could not read that file');
  reader.readAsText(file);
}

function askReset() {
  askConfirm(
    'Reset everything?',
    "This deletes all transactions, budgets and settings from this phone. It can't be undone — export a backup first if you might want them back.",
    'Reset everything',
    async () => {
      for (const s of ['tx', 'cats', 'meta', 'plan', 'planMonth']) await clearStore(s);
      await ensureSeed();
      S.settings = { ...DEFAULT_SETTINGS, onboarded: true };
      await saveSettings();
      S.cats = await idbGetAll('cats');
      await ensureCatOrder();
      S.plan = await idbGetAll('plan');
      S.planMonth = [];
      S.tx = [];
      S.viewMonth = ymNow();
      S.seenYm = ymNow();
      S.historyQuery = '';
      await ensurePlanMonth(ymNow());
      render();
      toast('Reset to the starter plan');
    }
  );
}

async function loadDemo() {
  if (!hasOnlyPlanTx()) {
    toast('Sample data is only available on a fresh ledger');
    return;
  }
  /* Start clean: remove auto plan entries and any previous sample data */
  await clearStore('tx'); await clearStore('planMonth');
  S.tx = []; S.planMonth = [];
  if (!S.plan.length) {
    let i = 0;
    for (const p of DEFAULT_PLAN) {
      const tpl = { ...p, order: i++ };
      await dbPut('plan', tpl);
      S.plan.push(tpl);
    }
  }
  /* Budgets: bills follow the plan, Other spends flexes at ₹15,000 (headroom over the demo's ~₹14.5k of monthly non-bill spends), plus demo category limits */
  const flexBudget = 1500000;
  let totalBudget = 0;
  for (const c of S.cats) {
    const tpls = S.plan.filter(p => p.kind === 'expense' && p.categoryId === c.id);
    if (tpls.length) c.budget = tpls.reduce((s, p) => s + p.amount, 0);
    else if (c.id === FLEX_CAT_ID) c.budget = flexBudget;
    else if (DEMO_BUDGETS[c.id]) c.budget = DEMO_BUDGETS[c.id] * 100;
    else c.budget = 0;
    if (c.type === 'expense') totalBudget += c.budget;
    await dbPut('cats', c);
  }
  S.settings.monthlyBudget = totalBudget;
  await saveSettings();

  const items = buildDemoData();
  for (const t of items) {
    await dbPut('tx', t);
    S.tx.push(t);
  }

  /* Plan entries for this month and the two before it */
  const nowYm = ymNow();
  const billDays = { 'plan-rent': 2, 'plan-emi': 5, 'plan-sip': 7 };
  for (const off of [2, 1, 0]) {
    const ym = addMonths(nowYm, -off);
    await ensurePlanMonth(ym);
    for (const tpl of sortPlan(S.plan)) {
      if (tpl.kind !== 'expense') continue;
      const occ = S.planMonth.find(o => o.ym === ym && o.planId === tpl.id && o.kind === 'expense');
      if (!occ) continue;
      /* This month rent is paid; EMI and SIP stay pending so the plan card shows both states */
      if (off === 0 && tpl.id !== 'plan-rent') continue;
      const dim = daysInMonth(ym);
      const payDay = billDays[tpl.id] || (3 + (tpl.order || 0));
      const dd = off === 0 ? Math.min(payDay, new Date().getDate(), dim) : Math.min(payDay, dim);
      const date = `${ym}-${pad2(Math.max(1, dd))}`;
      const tx = buildBillTx(occ, occ.amount, date);
      await dbPut('tx', tx);
      S.tx.push(tx);
      occ.status = 'paid'; occ.txId = tx.id; occ.paidDate = date; occ.paidAt = Date.now();
      await dbPut('planMonth', occ);
    }
  }
  S.viewMonth = nowYm;
  S.seenYm = nowYm;
  S.historyQuery = '';
  render();
  toast('Sample data loaded');
}

/* ================= ONBOARDING ================= */
/* Starter-plan fields: the public defaults are only examples — people can type their own
   numbers here and they are stored on this device only. */
const ONB_FIELDS = [
  { key: 'salary', input: '#onbSalary', def: () => planById('plan-salary')?.amount || 0, plus: true },
  { key: 'rent', input: '#onbRent', def: () => planById('plan-rent')?.amount || 0 },
  { key: 'emi', input: '#onbEmi', def: () => planById('plan-emi')?.amount || 0 },
  { key: 'sip', input: '#onbSip', def: () => planById('plan-sip')?.amount || 0 },
  { key: 'other', input: '#onbOther', def: () => catById(FLEX_CAT_ID)?.budget || 0 }
];
function onbFieldPaise(el, def) {
  const digits = String(el?.value || '').replace(/\D/g, '').slice(0, 8);
  const rupees = parseInt(digits || '0', 10);
  return rupees > 0 ? rupees * 100 : def;
}
function renderOnbPreview() {
  const vals = {};
  for (const f of ONB_FIELDS) vals[f.key] = onbFieldPaise($(f.input), f.def());
  for (const f of ONB_FIELDS) {
    const el = document.querySelector(`[data-onb-amt="${f.key}"]`);
    if (el) el.textContent = `${f.plus ? '+' : ''}${fmt(vals[f.key])}`;
  }
  const planTotal = vals.rent + vals.emi + vals.sip + vals.other;
  const hint = $('#onbBudgetHint');
  if (hint) hint.textContent = `(optional — defaults to your plan’s ${fmt(planTotal)})`;
  const budget = $('#onbBudget');
  if (budget) budget.placeholder = groupIndian(String(Math.round(planTotal / 100)));
}
function setOnbCustom(open) {
  const box = $('#onbCustom');
  if (!box) return;
  box.hidden = !open;
  const btn = document.querySelector('[data-action="onb-customize"]');
  if (btn) {
    btn.setAttribute('aria-expanded', String(open));
    const label = btn.querySelector('.onb-edit-label');
    if (label) label.textContent = open ? 'Hide number fields' : 'Edit these numbers';
  }
}
function toggleOnbCustomize() {
  const box = $('#onbCustom');
  if (!box) return;
  setOnbCustom(box.hidden);
}

function showOnboarding() {
  $('#shell').hidden = true;
  $('#onboarding').hidden = false;
  const ob = $('#onbBudget');
  if (ob) ob.value = '';
  for (const f of ONB_FIELDS) { const el = $(f.input); if (el) el.value = ''; }
  setOnbCustom(false);
  renderOnbPreview();
}

async function finishOnboarding() {
  /* Apply any private starter numbers typed into “Edit these numbers”, then save. */
  const tplFor = { salary: 'plan-salary', rent: 'plan-rent', emi: 'plan-emi', sip: 'plan-sip' };
  let personalized = false;
  let budgetsChanged = false;
  for (const key of ['salary', 'rent', 'emi', 'sip']) {
    const tpl = planById(tplFor[key]);
    const digits = String($(ONB_FIELDS.find(f => f.key === key)?.input)?.value || '').replace(/\D/g, '').slice(0, 8);
    const amount = parseInt(digits || '0', 10) * 100;
    if (!tpl || !amount || tpl.amount === amount) continue;
    tpl.amount = amount;
    await dbPut('plan', tpl);
    personalized = true;
    if (key !== 'salary') budgetsChanged = true;
  }
  const flex = catById(FLEX_CAT_ID);
  const otherDigits = String($('#onbOther')?.value || '').replace(/\D/g, '').slice(0, 8);
  const otherAmount = parseInt(otherDigits || '0', 10) * 100;
  if (flex && otherAmount && flex.budget !== otherAmount) {
    flex.budget = otherAmount;
    await dbPut('cats', flex);
    personalized = true;
    budgetsChanged = true;
  }
  if (budgetsChanged) {
    /* Category budgets tied to plan bills follow the new amounts. */
    for (const key of ['rent', 'emi', 'sip']) {
      const tpl = planById(tplFor[key]);
      const cat = catById(tpl?.categoryId || key);
      if (tpl && cat && cat.budget !== tpl.amount) { cat.budget = tpl.amount; await dbPut('cats', cat); }
    }
  }
  const digits = $('#onbBudget').value.replace(/\D/g, '').slice(0, 8);
  S.settings.onboarded = true;
  if (digits) {
    S.settings.monthlyBudget = parseInt(digits, 10) * 100;
    personalized = true;
  } else if (budgetsChanged) {
    S.settings.monthlyBudget = S.cats.filter(c => c.type === 'expense').reduce((sum, c) => sum + (c.budget || 0), 0);
    personalized = true;
  }
  await saveSettings();
  await ensurePlanMonth(ymNow());
  S.viewMonth = ymNow();
  S.seenYm = ymNow();
  showApp();
  toast(personalized ? 'Plan ready — you’re in control' : 'Your starter plan is ready');
}

let rollingMonth = false;
async function checkMonthRollover() {
  if (!S.settings.onboarded || rollingMonth) return;
  const ym = ymNow();
  if (!S.seenYm) { S.seenYm = ym; return; }
  if (ym === S.seenYm) return;
  rollingMonth = true;
  try {
    await ensurePlanMonth(ym);
    S.seenYm = ym;
    S.viewMonth = ym;
    render();
    toast(`${monthLong(ym)} plan is ready`);
  } catch (err) { /* try again next tick */ }
  finally { rollingMonth = false; }
}

function dismissInstall() {
  S.settings.installDismissed = true;
  saveSettings();
  render();
}

/* ================= ACTIONS ================= */
const actions = {
  'finish-onboarding': finishOnboarding,
  'onb-customize': toggleOnbCustomize,
  'add': () => openTxSheet(),
  'nav-home': () => switchScreen('home'),
  'nav-history': () => switchScreen('history'),
  'nav-budgets': () => switchScreen('budgets'),
  'nav-settings': () => switchScreen('settings'),
  'prev-month': () => shiftMonth(-1),
  'next-month': () => shiftMonth(1),
  'trend-month': el => { S.viewMonth = el.dataset.month; render(); },
  'edit-total-budget': () => openBudgetSheet('total'),
  'set-cat-budget': el => openBudgetSheet('category', el.dataset.id),
  'save-budget': saveBudget,
  'remove-budget': removeBudget,
  'open-bill': el => openBillSheet(el.dataset.id),
  'bill-paid': saveBillPaid,
  'bill-skip': skipBill,
  'bill-restore': restoreBill,
  'plan-income-tap': el => planIncomeTap(el.dataset.id),
  'edit-plan': el => openPlanSheet(el.dataset.id),
  'new-plan': () => openPlanSheet(),
  'plan-kind': el => { el.blur?.(); setPlanKind(el.dataset.type); },
  'pick-plan-cat': el => { el.blur?.(); pickPlanCat(el.dataset.id); },
  'save-plan': savePlan,
  'delete-plan': deletePlan,
  'close-sheet': () => closeSheet(),
  'tx-type': el => { el.blur?.(); setTxType(el.dataset.type); },
  'pick-cat': el => { el.blur?.(); pickCat(el.dataset.id); },
  'key': el => { el.blur?.(); keyPress(el.dataset.key); },
  'save-tx': saveTx,
  'delete-tx': deleteTx,
  'edit-tx': el => { const tx = S.tx.find(t => t.id === el.dataset.id); if (tx) openTxSheet(tx); },
  'edit-cat': el => openCatSheet(el.dataset.id),
  'new-cat': () => openCatSheet(),
  'cat-type': el => { el.blur?.(); setCatTypeDraft(el.dataset.type); },
  'pick-emoji': el => { el.blur?.(); pickEmoji(el.dataset.emoji); },
  'pick-color': el => { el.blur?.(); pickColor(el.dataset.color); },
  'save-cat': saveCat,
  'delete-cat': deleteCat,
  'confirm': runConfirm,
  'export-data': exportData,
  'import-data': () => $('#importFile').click(),
  'reset-data': askReset,
  'load-demo': loadDemo,
  'dismiss-install': dismissInstall
};

/* ================= EVENTS ================= */
function bindEvents() {
  document.addEventListener('click', e => {
    const el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    const fn = actions[el.dataset.action];
    if (!fn) return;
    fn(el, e);
  });

  document.addEventListener('keydown', e => {
    if (!activeSheet) return;
    if (e.key === 'Escape') { closeSheet(); return; }
    if (activeSheet.id !== 'sheet-tx') return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || tag === 'SELECT') return;
    if (/^\d$/.test(e.key)) { keyPress(e.key); e.preventDefault(); }
    else if (e.key === '.') { keyPress('.'); e.preventDefault(); }
    else if (e.key === 'Backspace') { keyPress('back'); e.preventDefault(); }
    else if (e.key === 'Enter') { saveTx(); e.preventDefault(); }
  });

  $('#budgetInput').addEventListener('input', e => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = digits ? groupIndian(digits) : '';
  });
  $('#budgetInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveBudget(); }
  });
  $('#onbBudget').addEventListener('input', e => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = digits ? groupIndian(digits) : '';
  });
  $('#onbBudget').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); finishOnboarding(); }
  });
  $('#onbCustom').addEventListener('input', e => {
    const el = e.target;
    if (!el || el.tagName !== 'INPUT') return;
    const digits = el.value.replace(/\D/g, '').slice(0, 8);
    el.value = digits ? groupIndian(digits) : '';
    renderOnbPreview();
  });
  $('#onbCustom').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); finishOnboarding(); }
  });
  $('#txNote').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveTx(); }
  });
  $('#catName').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveCat(); }
  });
  $('#billAmount').addEventListener('input', e => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = digits ? groupIndian(digits) : '';
  });
  $('#billAmount').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveBillPaid(); }
  });
  $('#billDate').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveBillPaid(); }
  });
  $('#planAmount').addEventListener('input', e => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8);
    e.target.value = digits ? groupIndian(digits) : '';
  });
  $('#planAmount').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); savePlan(); }
  });
  $('#planName').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); $('#planAmount').focus(); }
  });
  $('#importFile').addEventListener('change', e => {
    const f = e.target.files?.[0];
    if (f) handleImportFile(f);
    e.target.value = '';
  });
}

/* ================= STARTUP ================= */
async function boot() {
  try {
    await ensureSeed();
    const meta = await idbGet('meta', 'settings');
    S.settings = Object.assign({ ...DEFAULT_SETTINGS }, meta?.value || {});
    S.cats = await idbGetAll('cats');
    await ensureCatOrder();
    S.tx = await idbGetAll('tx');
    S.plan = await idbGetAll('plan');
    S.planMonth = await idbGetAll('planMonth');
    if (S.settings.onboarded) await ensurePlanMonth(ymNow());
  } catch (err) {
    S.storageOk = false;
    S.cats = DEFAULT_CATS.map((c, i) => ({ ...c, budget: DEFAULT_BUDGETS[c.id] || 0, builtin: true, order: i }));
    S.plan = DEFAULT_PLAN.map((p, i) => ({ ...p, order: i }));
    S.tx = [];
    S.planMonth = [];
  }
  S.viewMonth = ymNow();
  S.seenYm = ymNow();
  if (!S.settings.onboarded) showOnboarding();
  else showApp();
  registerSW();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkMonthRollover(); });
  window.addEventListener('focus', checkMonthRollover);
  setInterval(checkMonthRollover, 60000);
}

setupSheetDrag();
bindEvents();
boot();
