'use strict';
/* D Budget Tracker — income/expense ledger maths in integer cents.
   Pure logic, no DOM, no storage: the page owns localStorage and only
   ever stores data on this device. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DBudget = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  let nextId = 1;
  /* Real-calendar-date check: format alone let 2026-02-31 and 2026-13-45 through. */
  function isValidDate(date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return false;
    const y = +date.slice(0, 4), m = +date.slice(5, 7), d = +date.slice(8, 10);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }
  function makeTx(type, amountDollars, category, note, date) {
    if (type !== 'income' && type !== 'expense') throw new Error('Type must be income or expense.');
    const dollars = +amountDollars;
    if (!Number.isFinite(dollars)) throw new Error('Amount must be a number.');
    const amountCents = Math.round(dollars * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) throw new Error('Amount must be more than zero.');
    if (amountCents > 999999999999) throw new Error('Amount is too large.');
    if (!isValidDate(date)) throw new Error('Date must be a real date, YYYY-MM-DD.');
    return {
      id: nextId++, type, amountCents,
      category: String(category || 'Other').trim() || 'Other',
      note: String(note || ''), date
    };
  }
  function updateTx(list, id, fields) {
    const idx = list.findIndex(t => t.id === id);
    if (idx < 0) throw new Error('Entry not found.');
    const fresh = makeTx(fields.type, fields.amountDollars, fields.category, fields.note, fields.date);
    const out = list.slice();
    out[idx] = Object.assign({}, list[idx], fresh, { id: list[idx].id });
    return out;
  }
  function searchTx(list, query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return list.slice();
    return list.filter(t => (t.category + ' ' + (t.note || '') + ' ' + t.type).toLowerCase().includes(q));
  }
  function addTx(list, tx) { return list.concat([tx]); }
  function removeTx(list, id) { return list.filter(t => t.id !== id); }
  function signedCents(tx) { return tx.type === 'income' ? tx.amountCents : -tx.amountCents; }
  function balanceCents(list) { return list.reduce((a, t) => a + signedCents(t), 0); }
  function totalsByCategory(list, type) {
    const out = {};
    list.filter(t => t.type === type).forEach(t => { out[t.category] = (out[t.category] || 0) + t.amountCents; });
    return out;
  }
  function monthSummary(list, yyyyMm) {
    const inMonth = list.filter(t => t.date.startsWith(yyyyMm));
    return {
      incomeCents: inMonth.filter(t => t.type === 'income').reduce((a, t) => a + t.amountCents, 0),
      expenseCents: inMonth.filter(t => t.type === 'expense').reduce((a, t) => a + t.amountCents, 0),
      count: inMonth.length
    };
  }
  /* Running balance after each transaction, oldest first. */
  function runningBalances(list) {
    const sorted = list.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id);
    let bal = 0;
    return sorted.map(t => { bal += signedCents(t); return { id: t.id, balanceCents: bal }; });
  }
  function serialize(list) { return JSON.stringify(list); }
  function deserialize(json) {
    try {
      const arr = JSON.parse(json);
      if (!Array.isArray(arr)) return [];
      const seen = new Set();
      return arr.filter(t => t && (t.type === 'income' || t.type === 'expense') &&
        Number.isInteger(t.amountCents) && t.amountCents > 0 && isValidDate(t.date) &&
        typeof t.id === 'number' && Number.isFinite(t.id))
        .map(t => {
          /* Coerce text fields so a hand-edited or older save can never put
             "undefined" into category totals or the ledger. */
          const clean = Object.assign({}, t, {
            category: String(t.category || 'Other').trim() || 'Other',
            note: String(t.note == null ? '' : t.note)
          });
          /* Duplicate ids would make one delete button remove two entries. */
          if (seen.has(clean.id)) clean.id = nextId;
          seen.add(clean.id);
          if (clean.id >= nextId) nextId = clean.id + 1;
          return clean;
        });
    } catch (e) { return []; }
  }
  function fmt(cents) {
    const sign = cents < 0 ? '-' : '';
    const abs = Math.abs(cents);
    return sign + '$' + Math.floor(abs / 100).toLocaleString('en-AU') + '.' + String(abs % 100).padStart(2, '0');
  }
  /* Category budget limits for one month: budgets = {category: limitCents}.
     Returns per-category spent / limit / remaining / over flag. */
  function shiftMonth(yyyyMm, delta) {
    const y = +yyyyMm.slice(0, 4), m = +yyyyMm.slice(5, 7) - 1 + delta;
    const dt = new Date(Date.UTC(y, m, 1));
    return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0');
  }
  function spentByLowerCat(list, yyyyMm) {
    const out = {};
    list.filter(t => t.type === 'expense' && t.date.startsWith(yyyyMm))
      .forEach(t => { const k = t.category.toLowerCase(); out[k] = (out[k] || 0) + t.amountCents; });
    return out;
  }
  /* opts.rollover: last month's leftover (or overspend) carries into this
     month's limit, the way the paid envelope apps do it. Matching is
     case-insensitive so a "food" limit still counts "Food" spending. */
  function budgetStatus(list, budgets, yyyyMm, opts) {
    const spent = spentByLowerCat(list, yyyyMm);
    const prevSpent = opts && opts.rollover ? spentByLowerCat(list, shiftMonth(yyyyMm, -1)) : {};
    const out = {};
    Object.keys(budgets || {}).forEach(cat => {
      const baseLimit = Math.max(0, Math.round(+budgets[cat] || 0));
      const rolledCents = opts && opts.rollover ? baseLimit - (prevSpent[cat.toLowerCase()] || 0) : 0;
      const limitCents = baseLimit + rolledCents;
      const spentCents = spent[cat.toLowerCase()] || 0;
      out[cat] = { limitCents, baseLimitCents: baseLimit, rolledCents, spentCents, remainingCents: limitCents - spentCents, over: spentCents > limitCents };
    });
    return out;
  }
  /* ---- Recurring entries (scheduled bills / pay) ---- */
  function addDays(ymd, n) {
    const dt = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10) + n));
    return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0');
  }
  /* Occurrence i of a rule, always anchored on the rule's start date so a
     monthly rule starting on the 31st lands on Feb 28 then back to Mar 31
     (stepping from the clamped date would drift: 31 -> 28 -> 28). */
  function occurrenceDate(startDate, freq, i) {
    if (freq === 'weekly') return addDays(startDate, 7 * i);
    if (freq === 'fortnightly') return addDays(startDate, 14 * i);
    if (freq === 'monthly') {
      const y = +startDate.slice(0, 4), m = +startDate.slice(5, 7) - 1 + i, d = +startDate.slice(8, 10);
      const first = new Date(Date.UTC(y, m, 1));
      const ny = first.getUTCFullYear(), nm = first.getUTCMonth();
      const lastDay = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
      return ny + '-' + String(nm + 1).padStart(2, '0') + '-' + String(Math.min(d, lastDay)).padStart(2, '0');
    }
    throw new Error('Frequency must be weekly, fortnightly or monthly.');
  }
  function makeRule(type, amountDollars, category, note, freq, startDate) {
    const tx = makeTx(type, amountDollars, category, note, startDate);
    if (!['weekly', 'fortnightly', 'monthly'].includes(freq)) throw new Error('Frequency must be weekly, fortnightly or monthly.');
    return { id: tx.id, type: tx.type, amountCents: tx.amountCents, category: tx.category, note: tx.note, freq, startDate };
  }
  function ruleDates(rule, throughDate) {
    const dates = [];
    for (let i = 0; i < 1200; i++) { const d = occurrenceDate(rule.startDate, rule.freq, i); if (d > throughDate) break; dates.push(d); }
    return dates;
  }
  /* Post every due occurrence up to throughDate that is not already in the
     ledger (dedupe key: rule id + date), so re-running never double-posts. */
  function materializeRecurring(list, rules, throughDate) {
    const have = new Set(list.filter(t => t.recKey).map(t => t.recKey));
    const added = [];
    (rules || []).forEach(rule => {
      ruleDates(rule, throughDate).forEach(d => {
        const key = rule.id + '@' + d;
        if (have.has(key)) return;
        have.add(key);
        const tx = makeTx(rule.type, rule.amountCents / 100, rule.category, rule.note, d);
        tx.recKey = key; tx.recurringId = rule.id;
        added.push(tx);
      });
    });
    return list.concat(added);
  }
  function upcomingRecurring(rules, fromDate, days) {
    const until = addDays(fromDate, Math.max(0, Math.floor(+days || 0)));
    const out = [];
    (rules || []).forEach(rule => {
      for (let i = 0; i < 1200; i++) {
        const d = occurrenceDate(rule.startDate, rule.freq, i);
        if (d > until) break;
        if (d >= fromDate) out.push({ ruleId: rule.id, date: d, type: rule.type, amountCents: rule.amountCents, category: rule.category, note: rule.note });
      }
    });
    return out.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  }
  /* ---- Savings goals ---- */
  function goalStatus(goals) {
    const out = {};
    (goals || []).forEach(g => {
      const targetCents = Math.max(0, Math.round(+g.targetCents || 0));
      const savedCents = Math.max(0, Math.round(+g.savedCents || 0));
      out[g.name] = { targetCents, savedCents, remainingCents: Math.max(0, targetCents - savedCents),
        pct: targetCents > 0 ? Math.min(100, Math.floor(savedCents * 100 / targetCents)) : 0, done: targetCents > 0 && savedCents >= targetCents };
    });
    return out;
  }
  /* Income vs spending for the last n months ending at endYm, oldest first. */
  function monthlyTrend(list, endYm, n) {
    const out = [];
    for (let i = (n || 6) - 1; i >= 0; i--) {
      const ym = shiftMonth(endYm, -i);
      const s = monthSummary(list, ym);
      out.push({ ym, incomeCents: s.incomeCents, expenseCents: s.expenseCents, netCents: s.incomeCents - s.expenseCents });
    }
    return out;
  }
  /* Safe-to-spend per day: current balance spread over days left (min 1). */
  function safeToSpendPerDayCents(list, daysLeft) {
    const d = Math.max(1, Math.floor(+daysLeft || 1));
    return Math.floor(balanceCents(list) / d);
  }
  function csvCell(v) { const t = String(v == null ? '' : v); return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; }
  function toCSV(list) {
    const head = 'date,type,amount,category,note';
    const rows = list.slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:a.id-b.id)
      .map(t => [t.date, t.type, (t.amountCents/100).toFixed(2), t.category, t.note].map(csvCell).join(','));
    return [head].concat(rows).join('\n');
  }
  /* Character-level CSV parser: quoted fields may contain commas, quotes
     and newlines (the old line-split parser truncated multi-line notes). */
  function parseCSV(text) {
    const src = String(text || '').replace(/^﻿/, '');
    const rows = []; let row = [], cur = '', q = false;
    for (let k = 0; k < src.length; k++) { const ch = src[k];
      if (q) { if (ch === '"') { if (src[k + 1] === '"') { cur += '"'; k++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[k + 1] === '\n') k++;
        row.push(cur); cur = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = [];
      } else cur += ch;
    }
    row.push(cur); if (row.length > 1 || row[0] !== '') rows.push(row);
    const out = [];
    rows.forEach((cells, i) => {
      if (i === 0 && String(cells[0]).trim().toLowerCase() === 'date') return;
      try { out.push(makeTx(cells[1], cells[2], cells[3], cells[4] || '', String(cells[0] || '').trim())); } catch (e) { /* skip bad row */ }
    });
    return out;
  }
  return { makeTx, updateTx, searchTx, addTx, removeTx, balanceCents, totalsByCategory, monthSummary, runningBalances, budgetStatus, safeToSpendPerDayCents, toCSV, parseCSV, serialize, deserialize, fmt, isValidDate, shiftMonth, makeRule, materializeRecurring, upcomingRecurring, goalStatus, monthlyTrend, addDays };
});
