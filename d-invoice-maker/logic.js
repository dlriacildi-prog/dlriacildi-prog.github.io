'use strict';
/* D Invoice Maker — invoice maths in integer cents (no float drift).
   Pure logic, no DOM. Percentages are plain numbers (10 = 10%). */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DInvoice = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  function toCents(dollars) {
    const v = Math.round((+dollars || 0) * 100);
    if (!isFinite(v)) throw new Error('Bad amount.');
    return v;
  }
  function roundHalfUp(x) { return Math.floor(x + 0.5); }

  function lineTotalCents(item) {
    const qty = +item.qty || 0;
    if (qty < 0) throw new Error('Quantity cannot be negative.');
    if ((+item.price || 0) < 0) throw new Error('Price cannot be negative.');
    return roundHalfUp(qty * toCents(item.price));
  }

  /* items: [{desc, qty, price}] price in dollars. Discount comes off the
     subtotal first, then tax % is charged on the discounted amount.
     opts: { flatDiscountCents } — a fixed-amount discount used instead of
     the % when > 0; { otherCents } — extra charges (e.g. delivery) added
     after tax. Both optional; old 3-arg calls behave exactly as before. */
  function totals(items, discountPct, taxPct, opts) {
    const o = opts || {};
    const lines = (items || []).map(it => ({ desc: String(it.desc || ''), qty: +it.qty || 0, price: +it.price || 0, totalCents: lineTotalCents(it) }));
    const subtotalCents = lines.reduce((a, l) => a + l.totalCents, 0);
    const dPct = Math.min(100, Math.max(0, +discountPct || 0));
    const tPct = Math.max(0, +taxPct || 0);
    const flat = Math.max(0, Math.round(+o.flatDiscountCents || 0));
    const discountCents = flat > 0 ? Math.min(subtotalCents, flat) : roundHalfUp(subtotalCents * dPct / 100);
    const taxableCents = subtotalCents - discountCents;
    const taxCents = roundHalfUp(taxableCents * tPct / 100);
    const otherCents = Math.max(0, Math.round(+o.otherCents || 0));
    return {
      lines, subtotalCents, discountPct: dPct, discountCents,
      taxableCents, taxPct: tPct, taxCents, otherCents,
      totalCents: taxableCents + taxCents + otherCents
    };
  }

  const CURRENCIES = { AUD: '$', USD: '$', NZD: '$', EUR: '\u20AC', GBP: '\u00A3' };
  function fmt(cents, code) {
    const sym = CURRENCIES[code] || '$';
    const sign = cents < 0 ? '-' : '';
    const abs = Math.abs(cents);
    return sign + sym + Math.floor(abs / 100).toLocaleString('en-AU') + '.' + String(abs % 100).padStart(2, '0');
  }
  function dayDiff(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
  /* Payment status from issue/due dates: 'draft'|'due'|'overdue'|'paid'. */
  function dueStatus(dueDate, todayStr, paidCents, totalCents) {
    if (totalCents > 0 && paidCents >= totalCents) return { status: 'paid', daysOverdue: 0 };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate || '')) return { status: 'due', daysOverdue: 0 };
    const d = dayDiff(dueDate, todayStr);
    return d > 0 ? { status: 'overdue', daysOverdue: d } : { status: 'due', daysOverdue: 0, daysUntilDue: -d };
  }
  function balanceDueCents(totalCents, paidCents) { return Math.max(0, totalCents - Math.max(0, paidCents || 0)); }
  /* Simple late fee: percent per month, pro-rated by days overdue. */
  function lateFeeCents(balanceCents, pctPerMonth, daysOverdue) {
    if (balanceCents <= 0 || daysOverdue <= 0 || !(pctPerMonth > 0)) return 0;
    return roundHalfUp(balanceCents * (pctPerMonth / 100) * (daysOverdue / 30));
  }
  /* Ready-to-send polite chase message — built on-device, nothing sent. */
  function chaseMessage(o) {
    const bits = ['Hi ' + (o.to || 'there') + ', a friendly reminder that invoice ' + (o.number || '') +
      ' for ' + fmt(o.balanceCents, o.currency) + ' was due on ' + (o.dueDate || '') + '.'];
    if (o.daysOverdue > 0) bits.push('It is now ' + o.daysOverdue + ' day' + (o.daysOverdue === 1 ? '' : 's') + ' overdue.');
    if (o.lateFeeCents > 0) bits.push('A late fee of ' + fmt(o.lateFeeCents, o.currency) + ' applies, bringing the balance to ' + fmt(o.balanceCents + o.lateFeeCents, o.currency) + '.');
    bits.push('Payment details: ' + (o.paymentDetails || 'see invoice') + '. Thanks very much — ' + (o.from || ''));
    return bits.join(' ');
  }
  /* Next date for a repeating invoice (duplicate-and-reschedule is the
     paid rivals' workaround; the schedule maths is free here, local-only). */
  function nextDate(dateStr, freq) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return '';
    const d = new Date(dateStr + 'T00:00:00Z');
    if (isNaN(d)) return '';
    if (freq === 'weekly') d.setUTCDate(d.getUTCDate() + 7);
    else if (freq === 'fortnightly') d.setUTCDate(d.getUTCDate() + 14);
    else if (freq === 'monthly' || freq === 'quarterly' || freq === 'yearly') {
      const add = freq === 'monthly' ? 1 : freq === 'quarterly' ? 3 : 12;
      const day = d.getUTCDate();
      d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + add);
      const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      d.setUTCDate(Math.min(day, last));
    } else return '';
    return d.toISOString().slice(0, 10);
  }
  /* EXTRA: unlimited on-device invoice library summary — paid rivals cap
     saved invoices per month (3 on the entry tier) and charge for unlimited.
     list: [{totalCents, paidCents}] -> counts + outstanding cents. */
  function summariseLibrary(list) {
    const rows = Array.isArray(list) ? list : [];
    let paid = 0, outstandingCents = 0;
    for (const r of rows) {
      const bal = balanceDueCents(+r.totalCents || 0, +r.paidCents || 0);
      if (bal === 0 && (+r.totalCents || 0) > 0) paid++;
      outstandingCents += bal;
    }
    return { count: rows.length, paidCount: paid, outstandingCents };
  }
  /* Simple on-device expense log total (desc + amount rows). */
  function sumExpenses(list) {
    const rows = Array.isArray(list) ? list : [];
    return rows.reduce((a, r) => a + Math.max(0, toCents(r && r.amount)), 0);
  }
  /* CSV for the saved-invoice library — a basic report the user owns. */
  function libraryCsv(list) {
    const esc = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['Number', 'Date', 'Due', 'Client', 'Currency', 'Total', 'Paid', 'Balance']];
    for (const x of (Array.isArray(list) ? list : [])) {
      const s = x.summary || {};
      const total = +s.totalCents || 0, paid = +s.paidCents || 0;
      rows.push([x.num || '', x.date || '', x.due || '', x.to || '', x.currency || '',
        (total / 100).toFixed(2), (paid / 100).toFixed(2), (Math.max(0, total - paid) / 100).toFixed(2)]);
    }
    return rows.map(r => r.map(esc).join(',')).join('\n');
  }
  return { toCents, lineTotalCents, totals, fmt, CURRENCIES, dueStatus, balanceDueCents, lateFeeCents, chaseMessage, nextDate, summariseLibrary, sumExpenses, libraryCsv };
});
