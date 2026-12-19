'use strict';

/* ============================================================
   Paisa — Part 2: screen rendering
   ============================================================ */

function txRow(t) {
  const c = catById(t.categoryId) || fallbackCat(t.type);
  const sign = t.type === 'income' ? '+' : '−';
  const note = (t.note || '').trim();
  const primary = note || c.name;
  const sub = note ? c.name : (t.type === 'income' ? 'Income' : '');
  return `<button type="button" class="tx-row" data-action="edit-tx" data-id="${t.id}">
    <span class="tx-emoji" style="--c:${c.color}">${c.emoji}</span>
    <span class="tx-main">
      <span class="tx-name">${esc(primary)}</span>
      ${sub ? `<span class="tx-sub">${esc(sub)}</span>` : ''}
    </span>
    <span class="tx-amt ${t.type}">${sign}${fmt(t.amount)}</span>
  </button>`;
}

function emptyHTML({ emoji = '🧾', title, text, action = '' }) {
  return `<div class="empty">
    <div class="empty-emoji">${emoji}</div>
    <p class="empty-title">${esc(title)}</p>
    <p class="empty-text">${text}</p>
    ${action}
  </div>`;
}

function donutParts(entries, max = 4) {
  const parts = entries.slice(0, max).map(e => ({ label: e.cat.name, value: e.amount, color: e.cat.color }));
  const rest = entries.slice(max).reduce((s, e) => s + e.amount, 0);
  if (rest > 0) parts.push({ label: 'Everything else', value: rest, color: '#A7B1AA' });
  return parts;
}

function donutSVG(parts, size = 128, stroke = 16) {
  const r = (size - stroke) / 2;
  const cx = size / 2, cy = size / 2;
  const C = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let offset = 0;
  const segs = parts.map(p => {
    const frac = p.value / total;
    const len = Math.max(frac * C - 2.5, 1.5);
    const el = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${p.color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${-offset}"/>`;
    offset += frac * C;
    return el;
  }).join('');
  return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">${segs}</svg>`;
}

/* ================= MONTHLY PLAN ================= */
function planOccTx(o) {
  return o && o.txId ? S.tx.find(t => t.id === o.txId) : null;
}

function planIncomeRowHTML(o) {
  const c = planCat(o);
  const tx = planOccTx(o);
  if (o.status === 'added' && tx) {
    return `<button type="button" class="plan-row" data-action="edit-tx" data-id="${tx.id}">
      <span class="plan-ico" style="--c:${c.color}">${c.emoji}</span>
      <span class="plan-main">
        <span class="plan-name">${esc(o.name)}</span>
        <span class="plan-sub">Added to income · ${shortDate(tx.date)}</span>
      </span>
      <span class="plan-right"><span class="plan-amt pos">+${fmt(tx.amount)}</span></span>
    </button>`;
  }
  return `<button type="button" class="plan-row" data-action="plan-income-tap" data-id="${o.id}">
    <span class="plan-ico" style="--c:${c.color};opacity:.55">${c.emoji}</span>
    <span class="plan-main">
      <span class="plan-name" style="color:var(--ink-3)">${esc(o.name)}</span>
      <span class="plan-sub">Removed · tap to add it back</span>
    </span>
    <span class="plan-right"><span class="plan-amt skipped">+${fmt(o.amount)}</span></span>
  </button>`;
}

function planBillRowHTML(o) {
  const c = planCat(o);
  const tx = planOccTx(o);
  if (o.status === 'paid' && tx) {
    return `<button type="button" class="plan-row" data-action="edit-tx" data-id="${tx.id}">
      <span class="plan-ico" style="--c:${c.color}">${c.emoji}</span>
      <span class="plan-main">
        <span class="plan-name">${esc(o.name)}</span>
        <span class="plan-sub">Paid · ${shortDate(o.paidDate || tx.date)}</span>
      </span>
      <span class="plan-right">
        <span class="plan-amt">${fmt(tx.amount)}</span>
        <span class="plan-tag-txt paid">✓ Paid</span>
      </span>
    </button>`;
  }
  if (o.status === 'skipped') {
    return `<button type="button" class="plan-row" data-action="open-bill" data-id="${o.id}">
      <span class="plan-ico" style="--c:${c.color};opacity:.55">${c.emoji}</span>
      <span class="plan-main">
        <span class="plan-name" style="color:var(--ink-2)">${esc(o.name)}</span>
        <span class="plan-sub">Skipped this month · tap to restore</span>
      </span>
      <span class="plan-right">
        <span class="plan-amt skipped">${fmt(o.amount)}</span>
        <span class="plan-tag-txt muted">Skipped</span>
      </span>
    </button>`;
  }
  return `<button type="button" class="plan-row" data-action="open-bill" data-id="${o.id}">
    <span class="plan-ico" style="--c:${c.color}">${c.emoji}</span>
    <span class="plan-main">
      <span class="plan-name">${esc(o.name)}</span>
      <span class="plan-sub">${o.ym < ymNow() ? 'Not marked paid' : 'Due this month'}</span>
    </span>
    <span class="plan-right">
      <span class="plan-amt">${fmt(o.amount)}</span>
      <span class="plan-tag-txt">Mark paid ›</span>
    </span>
  </button>`;
}

function planFlexHTML(ym) {
  const flex = catById(FLEX_CAT_ID);
  if (!flex || !(flex.budget > 0)) return '';
  const spent = flexSpent(ym);
  const b = flex.budget;
  const over = spent > b;
  const pct = Math.min(100, Math.round((spent / b) * 100));
  return `<button type="button" class="plan-flex" data-action="set-cat-budget" data-id="${flex.id}">
    <span class="plan-flex-head">
      <span class="plan-flex-title"><span class="plan-ico" style="--c:${flex.color}">${flex.emoji}</span>${esc(flex.name)}</span>
      <span class="plan-flex-amt"><strong>${fmt(spent)}</strong> of ${fmt(b)}</span>
    </span>
    <span class="bar"><span class="bar-fill ${over ? 'over' : ''}" style="width:${pct}%"></span></span>
    <span class="plan-flex-foot">
      <span class="${over ? 'neg' : 'pos'}">${over ? fmt(spent - b) + ' over' : fmt(b - spent) + ' left'}</span>
      <span>${pct}% used</span>
    </span>
  </button>`;
}

function planCardHTML(ym) {
  const occs = monthPlan(ym);
  if (!occs.length) return '';
  const incomes = occs.filter(o => o.kind === 'income');
  const rank = o => {
    if (o.status === 'paid' && !planOccTx(o)) return 0;
    return o.status === 'paid' ? 2 : o.status === 'skipped' ? 1 : 0;
  };
  const bills = occs.filter(o => o.kind === 'expense')
    .sort((a, b) => rank(a) - rank(b) || (a.order || 0) - (b.order || 0));
  let inner = '';
  if (incomes.length) inner += incomes.map(planIncomeRowHTML).join('');
  if (bills.length) inner += `<div class="plan-label">Bills</div>` + bills.map(planBillRowHTML).join('');
  inner += planFlexHTML(ym);
  if (!inner) return '';
  return `<section class="card plan-card">
    <div class="card-head">
      <h2 class="card-title">Monthly plan</h2>
      <button type="button" class="card-link" data-action="nav-settings">Edit plan</button>
    </div>
    ${inner}
  </section>`;
}

/* ================= HOME ================= */
function renderHome(sec) {
  const ym = S.viewMonth;
  const list = monthList(ym);
  const { exp, inc } = sumTx(list);
  const budget = S.settings.monthlyBudget || 0;
  const isNow = ym === ymNow();
  const dim = daysInMonth(ym);
  const todayD = new Date().getDate();
  const daysLeft = Math.max(1, dim - todayD + 1);

  const pendingTotal = isNow ? pendingBills(ym).total : 0;
  const available = budget - exp - pendingTotal;
  const over = budget > 0 && exp > budget;
  const short = budget > 0 && !over && available < 0;
  const pct = budget > 0 ? Math.min(100, (exp / budget) * 100) : 0;
  const leftText = over
    ? fmt(exp - budget) + ' over budget'
    : short
      ? fmt(-available) + ' short after bills'
      : fmt(available) + (pendingTotal > 0 ? ' left after bills' : ' left');

  const hero = `<section class="hero">
    <p class="hero-label">Spent in ${monthLong(ym)}</p>
    <p class="hero-amount">${fmt(exp)}</p>
    ${budget > 0 ? `
      <div class="hero-bar"><div class="hero-bar-fill ${over || short ? 'over' : ''}" style="width:${pct}%"></div></div>
      <div class="hero-row">
        <span class="hero-left ${over || short ? 'over' : ''}">${leftText}</span>
        <span class="hero-right">of ${fmt(budget)} budget</span>
      </div>` : `
      <button type="button" class="hero-set" data-action="edit-total-budget">Set a monthly budget ${chevRSmall}</button>`}
  </section>`;

  const net = inc - exp;
  const incomeSub = inc > 0
    ? (net >= 0 ? `Net <span class="up">+${fmt(net)}</span>` : `Net <span class="down">${fmt(net)}</span>`)
    : 'No income logged';

  let perVal, perLabel, perSub;
  if (budget > 0 && isNow) {
    const remaining = available;
    perLabel = 'Left per day';
    if (remaining > 0) {
      perVal = fmt(Math.floor(remaining / (daysLeft * 100)) * 100);
      perSub = pendingTotal > 0
        ? `after bills · ${daysLeft} day${daysLeft === 1 ? '' : 's'}`
        : `for ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
    } else {
      perVal = fmt(0);
      perSub = 'budget used up';
    }
  } else {
    const elapsed = isNow ? Math.max(1, todayD) : dim;
    perVal = fmt(Math.round(exp / elapsed));
    perLabel = 'Average per day';
    perSub = isNow ? `${daysLeft} day${daysLeft === 1 ? '' : 's'} to go` : `across ${dim} days`;
  }

  const stats = `<div class="stats-row">
    <div class="stat-card">
      <p class="stat-label">Income</p>
      <p class="stat-value ${inc > 0 ? 'pos' : 'dim'}">${inc > 0 ? '+' + fmt(inc) : '—'}</p>
      <p class="stat-sub">${incomeSub}</p>
    </div>
    <div class="stat-card">
      <p class="stat-label">${perLabel}</p>
      <p class="stat-value ${perVal === '₹0' ? 'dim' : ''}">${perVal}</p>
      <p class="stat-sub">${perSub}</p>
    </div>
  </div>`;

  let content = '';
  if (list.length === 0) {
    content = `<section class="card">
      ${emptyHTML({
        emoji: '🧾',
        title: 'A clean slate',
        text: `No spending or income in ${monthLong(ym)} yet. Add your first entry and Paisa shows you where it goes.`,
        action: '<button type="button" class="btn btn-primary" data-action="add">Add expense</button>'
      })}
    </section>`;
  } else {
    if (exp > 0) {
      const entries = expenseByCategory(list);
      const parts = donutParts(entries);
      const legend = parts.map(p => `<div class="legend-row">
        <span class="legend-dot" style="--c:${p.color}"></span>
        <span class="legend-name">${esc(p.label)}</span>
        <span class="legend-amt">${fmt(p.value)}</span>
        <span class="legend-pct">${Math.round((p.value / exp) * 100)}%</span>
      </div>`).join('');
      content += `<section class="card">
        <div class="card-head"><h2 class="card-title">Where it went</h2><span class="card-sub">${monthNameShort(ym)}</span></div>
        <div class="donut-flex">
          <div class="donut-wrap">
            ${donutSVG(parts)}
            <div class="donut-center">
              <span class="donut-total-label">Spent</span>
              <span class="donut-total-val">${fmt(exp)}</span>
            </div>
          </div>
          <div class="legend">${legend}</div>
        </div>
      </section>`;
    }
    const recent = sortTx(list).slice(0, 5);
    content += `<section class="card">
      <div class="card-head"><h2 class="card-title">Recent</h2><button type="button" class="card-link" data-action="nav-history">See all</button></div>
      <div class="tx-list">${recent.map(txRow).join('')}</div>
    </section>`;
  }

  const showInstall = isIOS && !isStandalone() && !S.settings.installDismissed;
  sec.innerHTML = topbarHTML({ title: '<h1 class="wordmark">Paisa<span class="dot">.</span></h1>' }) + `
    <div class="screen-body">
      ${showInstall ? installBannerHTML() : ''}
      ${hero}
      ${planCardHTML(ym)}
      ${stats}
      ${content}
    </div>`;
}

/* ================= HISTORY ================= */
function historyListInnerHTML(list, q) {
  if (!list.length) {
    return q
      ? emptyHTML({ emoji: '🔍', title: 'No matches', text: `Nothing in ${monthLong(S.viewMonth)} matches “${esc(q)}”.` })
      : emptyHTML({
          emoji: '🧾',
          title: 'Nothing here yet',
          text: `No spending or income in ${monthLong(S.viewMonth)}.`,
          action: '<button type="button" class="btn btn-primary" data-action="add">Add transaction</button>'
        });
  }
  let html = '';
  let last = '';
  for (const t of list) {
    if (t.date !== last) {
      const day = list.filter(x => x.date === t.date);
      const { exp, inc } = sumTx(day);
      const dayNet = inc - exp;
      const label = dayNet === 0 ? '' : `${dayNet < 0 ? '−' : '+'}${fmt(Math.abs(dayNet))}`;
      html += `<div class="day-head">
        <span class="day-date">${dayLabel(t.date)}</span>
        <span class="day-total ${dayNet > 0 ? 'pos' : ''}">${label}</span>
      </div>`;
      last = t.date;
    }
    html += txRow(t);
  }
  return html;
}

function filteredHistory() {
  const all = sortTx(monthList(S.viewMonth));
  const q = S.historyQuery.trim().toLowerCase();
  if (!q) return { list: all, q };
  const list = all.filter(t => (t.note || '').toLowerCase().includes(q) || catName(t).toLowerCase().includes(q));
  return { list, q };
}

function updateHistoryList() {
  const { list, q } = filteredHistory();
  const inner = $('#historyListInner');
  if (inner) inner.innerHTML = historyListInnerHTML(list, q);
}

function trendHTML() {
  const ym = S.viewMonth;
  const months = [];
  for (let i = 5; i >= 0; i--) months.push(addMonths(ym, -i));
  const vals = months.map(m => sumTx(monthList(m)).exp);
  if (vals.every(v => v === 0)) return '';
  const max = Math.max(...vals, 1);
  const bars = months.map((m, i) => {
    const v = vals[i];
    const h = v ? Math.max(7, Math.round((v / max) * 100)) : 2;
    return `<button type="button" class="trend-col ${m === ym ? 'current' : ''}" data-action="trend-month" data-month="${m}" aria-label="${monthShort(m)}: ${fmt(v)} spent">
      <span class="trend-bar-wrap"><span class="trend-bar" style="height:${h}%"></span></span>
      <span class="trend-label">${monthNameShort(m)}</span>
    </button>`;
  }).join('');
  return `<section class="card">
    <div class="card-head"><h2 class="card-title">Spending trend</h2><span class="card-sub">Last 6 months</span></div>
    <div class="trend-bars">${bars}</div>
  </section>`;
}

function renderHistory(sec) {
  const { exp, inc } = sumTx(monthList(S.viewMonth));
  const { list, q } = filteredHistory();
  sec.innerHTML = topbarHTML({ title: '<h1 class="screen-title">History</h1>' }) + `
    <div class="screen-body">
      <div class="search-wrap">
        <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>
        <input id="historySearch" class="search-input" type="search" placeholder="Search notes and categories" aria-label="Search this month" autocomplete="off">
      </div>
      <div class="month-summary">
        <div class="ms-item"><p class="ms-label">Spent</p><p class="ms-val">${fmt(exp)}</p></div>
        <div class="ms-item"><p class="ms-label">Income</p><p class="ms-val pos">+${fmt(inc)}</p></div>
      </div>
      <section class="card history-list-card"><div id="historyListInner">${historyListInnerHTML(list, q)}</div></section>
      ${trendHTML()}
    </div>`;
  const input = $('#historySearch');
  input.value = S.historyQuery;
  input.addEventListener('input', e => {
    S.historyQuery = e.target.value;
    updateHistoryList();
  });
}

/* ================= BUDGETS ================= */
function budgetRowHTML(c, spent) {
  const b = c.budget || 0;
  if (!b) {
    return `<button type="button" class="budget-row unset" data-action="set-cat-budget" data-id="${c.id}">
      <span class="br-top">
        <span class="br-emoji" style="--c:${c.color}">${c.emoji}</span>
        <span class="br-name">${esc(c.name)}</span>
        <span class="set-chip">Set budget</span>
      </span>
    </button>`;
  }
  const over = spent > b;
  const pct = Math.min(100, Math.round((spent / b) * 100));
  return `<button type="button" class="budget-row" data-action="set-cat-budget" data-id="${c.id}">
    <span class="br-top">
      <span class="br-emoji" style="--c:${c.color}">${c.emoji}</span>
      <span class="br-name">${esc(c.name)}</span>
      <span class="br-amt"><strong>${fmt(spent)}</strong> / ${fmt(b)}</span>
    </span>
    <span class="br-bar bar"><span class="bar-fill ${over ? 'over' : ''}" style="width:${pct}%;--c:${c.color}"></span></span>
    <span class="br-foot">
      <span class="br-left ${over ? 'neg' : 'pos'}">${over ? fmt(spent - b) + ' over' : fmt(b - spent) + ' left'}</span>
      <span>${Math.round((spent / b) * 100)}%</span>
    </span>
  </button>`;
}

function renderBudgets(sec) {
  const ym = S.viewMonth;
  const list = monthList(ym);
  const { exp } = sumTx(list);
  const budget = S.settings.monthlyBudget || 0;
  const spentMap = new Map();
  for (const t of list) {
    if (t.type === 'expense') spentMap.set(t.categoryId, (spentMap.get(t.categoryId) || 0) + t.amount);
  }

  let totalCard;
  if (budget > 0) {
    const over = exp > budget;
    const pct = Math.min(100, Math.round((exp / budget) * 100));
    totalCard = `<section class="card budget-total-card">
      <div class="bt-head">
        <span class="bt-label">Monthly budget</span>
        <button type="button" class="bt-edit" data-action="edit-total-budget">Edit</button>
      </div>
      <div class="bt-value">${fmt(budget)}</div>
      <div class="bt-bar bar"><span class="bar-fill ${over ? 'over' : ''}" style="width:${pct}%"></span></div>
      <div class="bt-meta">
        <span><strong>${fmt(exp)}</strong> spent</span>
        <span class="${over ? 'over' : ''}">${over ? fmt(exp - budget) + ' over' : fmt(budget - exp) + ' left'}</span>
      </div>
    </section>`;
  } else {
    totalCard = `<section class="card bt-empty">
      ${emptyHTML({
        emoji: '🎯',
        title: 'Give your money a job',
        text: "Set a monthly budget and Paisa shows what's safe to spend each day.",
        action: '<button type="button" class="btn btn-primary" data-action="edit-total-budget">Set monthly budget</button>'
      })}
    </section>`;
  }

  const cats = S.cats.filter(c => c.type === 'expense');
  /* Other spends is the flexible envelope: every expense outside fixed plan bills */
  const billCatIds = planExpenseCatIds(ym);
  const spentFor = c => c.id === FLEX_CAT_ID
    ? list.reduce((s, t) => s + (t.type === 'expense' && !billCatIds.has(t.categoryId) ? t.amount : 0), 0)
    : (spentMap.get(c.id) || 0);
  const withBudget = cats.filter(c => c.budget > 0)
    .sort((a, b) => spentFor(b) / b.budget - spentFor(a) / a.budget);
  const without = cats.filter(c => !c.budget);

  const rows = [...withBudget, ...without].map(c => budgetRowHTML(c, spentFor(c))).join('');
  const categorySection = `<p class="section-label">Category budgets</p>
    <section class="card budget-list-card">${rows}</section>
    <p class="budget-note">Limits apply every month. Other spends counts everything outside your fixed bills.</p>`;

  sec.innerHTML = topbarHTML({ title: '<h1 class="screen-title">Budgets</h1>' }) + `
    <div class="screen-body">
      ${totalCard}
      ${categorySection}
    </div>`;
}

/* ================= SETTINGS ================= */
function setRow({ label, value = '', action = '', danger = false, chev = true, icon = '', id = '' }) {
  const inner = `${icon ? `<span class="set-icon">${icon}</span>` : ''}
    <span class="set-row-label">${label}</span>
    ${value ? `<span class="set-row-value">${value}</span>` : ''}
    ${chev ? chevRSmall : ''}`;
  if (!action) return `<div class="set-row">${inner}</div>`;
  return `<button type="button" class="set-row ${danger ? 'danger' : ''}" data-action="${action}" ${id ? `data-id="${id}"` : ''}>${inner}</button>`;
}

function renderSettings(sec) {
  const budget = S.settings.monthlyBudget || 0;
  const showInstall = isIOS && !isStandalone() && !S.settings.installDismissed;

  const planRows = sortPlan(S.plan).map(p => {
    const c = planCat(p);
    return `<button type="button" class="set-row" data-action="edit-plan" data-id="${p.id}">
      <span class="set-icon" style="--c:${c.color};background:color-mix(in srgb, ${c.color} 13%, transparent)">${c.emoji}</span>
      <span class="set-row-label">${esc(p.name)}</span>
      <span class="set-row-value ${p.kind === 'income' ? 'pos' : ''}">${p.kind === 'income' ? '+' : ''}${fmt(p.amount)}</span>
      ${chevRSmall}
    </button>`;
  }).join('');

  const catRows = S.cats.map(c => `<button type="button" class="set-row" data-action="edit-cat" data-id="${c.id}">
    <span class="set-icon" style="--c:${c.color};background:color-mix(in srgb, ${c.color} 13%, transparent)">${c.emoji}</span>
    <span class="set-row-label">${esc(c.name)}</span>
    ${c.budget ? `<span class="set-row-value">${fmt(c.budget)}</span>` : ''}
    ${chevRSmall}
  </button>`).join('');

  const plusSmall = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
  sec.innerHTML = topbarHTML({ title: '<h1 class="screen-title">Settings</h1>', monthNav: false }) + `
    <div class="screen-body">
      ${showInstall ? installBannerHTML() : ''}

      <p class="section-label">Monthly plan</p>
      <section class="set-group">
        ${planRows}
        <button type="button" class="set-row" data-action="new-plan">
          <span class="set-icon">${plusSmall}</span>
          <span class="set-row-label">New plan item</span>
          ${chevRSmall}
        </button>
      </section>
      <p class="plan-settings-note">Income is added automatically each month. Bills stay pending on Home until you mark them paid.</p>

      <p class="section-label">Money</p>
      <section class="set-group">
        ${setRow({ label: 'Monthly budget', value: budget ? fmt(budget) : 'Not set', action: 'edit-total-budget' })}
        ${setRow({ label: 'Currency', value: 'Indian Rupee (₹)', chev: false })}
      </section>

      <p class="section-label">Categories</p>
      <section class="set-group">
        ${catRows}
        <button type="button" class="set-row" data-action="new-cat">
          <span class="set-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span>
          <span class="set-row-label">New category</span>
          ${chevRSmall}
        </button>
      </section>

      <p class="section-label">Your data</p>
      <section class="set-group">
        ${setRow({ label: 'Export backup', action: 'export-data' })}
        ${setRow({ label: 'Import backup', action: 'import-data' })}
        ${hasOnlyPlanTx() ? setRow({ label: 'Load sample data', action: 'load-demo' }) : ''}
        ${setRow({ label: 'Reset everything', action: 'reset-data', danger: true, chev: false })}
      </section>

      <p class="section-label">About</p>
      <section class="card about-card">
        <div class="about-name">Paisa<span class="dot">.</span></div>
        <p>Version 1.1 · Private by design — your transactions stay in this phone's storage. Export a backup now and then.</p>
        <p>To install on your iPhone: open this site in Safari, tap Share, then “Add to Home Screen”.</p>
      </section>
    </div>`;
}

/* ================= DEMO DATA ================= */
function buildDemoData() {
  const now = new Date();
  const items = [];
  const add = (off, day, type, cat, amt, note) => {
    const base = new Date(now.getFullYear(), now.getMonth() - off, 1);
    const dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    const dd = Math.min(day, dim);
    if (off === 0 && dd > now.getDate()) return;
    const date = `${base.getFullYear()}-${pad2(base.getMonth() + 1)}-${pad2(dd)}`;
    items.push({
      id: uid(), type, categoryId: cat, amount: Math.round(amt * 100), note, date,
      createdAt: new Date(base.getFullYear(), base.getMonth(), dd, 10, items.length).getTime()
    });
  };
  for (const off of [0, 1, 2]) {
    /* salary and rent come from the monthly plan so they aren't duplicated here */
    add(off, 3, 'expense', 'utilities', 1840 + off * 60, 'Electricity bill');
    add(off, 5, 'expense', 'subs', 649, 'Netflix');
    add(off, 6, 'expense', 'subs', 199, 'Spotify');
    add(off, 2, 'expense', 'groceries', 1280 + off * 90, 'BigBasket');
    add(off, 9, 'expense', 'groceries', 940 + off * 40, 'Blinkit');
    add(off, 16, 'expense', 'groceries', 1520 - off * 60, 'BigBasket');
    add(off, 22, 'expense', 'groceries', 860, 'Local market');
    add(off, 3, 'expense', 'food', 320, 'Swiggy — dinner');
    add(off, 7, 'expense', 'food', 180, 'Chai & snacks');
    add(off, 11, 'expense', 'food', 540, 'Zomato');
    add(off, 15, 'expense', 'food', 260, 'Cafe');
    add(off, 18, 'expense', 'food', 420, 'Swiggy');
    add(off, 4, 'expense', 'transport', 120, 'Auto to office');
    add(off, 8, 'expense', 'transport', 90, 'Metro card');
    add(off, 12, 'expense', 'transport', 220, 'Ola');
    add(off, 17, 'expense', 'transport', 60, 'Auto');
    add(off, 10, 'expense', 'shopping', 1299 + off * 100, 'Clothing');
    add(off, 13, 'expense', 'fun', 500, 'Movie tickets');
    add(off, 14, 'expense', 'health', 350 + off * 50, 'Pharmacy');
    add(off, 19, 'expense', 'education', 499, 'Kindle book');
    add(off, 12, 'income', 'business', 8000, 'Freelance project');
    add(off, 24, 'expense', 'travel', 1800, 'Weekend trip');
  }
  return items;
}

const DEMO_BUDGETS = {
  food: 6000, groceries: 9000, transport: 3000, utilities: 2500,
  shopping: 4000, fun: 2500, health: 2000, subs: 1200, travel: 4000, education: 1000
};
