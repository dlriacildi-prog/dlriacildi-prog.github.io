'use strict';
/* D Habit Tracker — daily check-ins and streak maths.
   Dates are 'YYYY-MM-DD' strings; day arithmetic is done in UTC so
   daylight-saving changes can never shift a day. "Today" is the LOCAL
   calendar day (not UTC) — using UTC made the app a day behind for
   users east of Greenwich in the morning. Pure logic, no DOM. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DHabit = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  function parseDay(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) throw new Error('Date must be YYYY-MM-DD.');
    const [y, m, d] = s.split('-').map(Number);
    const ms = Date.UTC(y, m - 1, d);
    // Reject impossible calendar dates (2026-02-30, 2026-13-01) that
    // Date.UTC would otherwise silently roll into a different day.
    const back = new Date(ms);
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) {
      throw new Error('Date must be a real calendar date (YYYY-MM-DD).');
    }
    return ms;
  }
  function isValidDay(s) { try { parseDay(s); return true; } catch (e) { return false; } }
  function fmtDay(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function addDays(s, n) { return fmtDay(parseDay(s) + n * 86400000); }
  function today() {
    const now = new Date();
    const p = (v) => String(v).padStart(2, '0');
    return now.getFullYear() + '-' + p(now.getMonth() + 1) + '-' + p(now.getDate());
  }
  function weekdayOf(s) { return new Date(parseDay(s)).getUTCDay(); } // 0=Sun..6=Sat
  function daysInMonth(yyyyMm) {
    const [y, m] = String(yyyyMm).split('-').map(Number);
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  function toggleCheck(checks, date) {
    parseDay(date);
    const set = new Set(checks);
    if (set.has(date)) set.delete(date); else set.add(date);
    return Array.from(set).sort();
  }
  function isChecked(checks, date) { return (checks || []).indexOf(date) !== -1; }

  function currentStreak(checks, todayStr) {
    const set = new Set(checks);
    let cursor = null;
    if (set.has(todayStr)) cursor = todayStr;
    else if (set.has(addDays(todayStr, -1))) cursor = addDays(todayStr, -1);
    if (!cursor) return 0;
    let streak = 0;
    while (set.has(cursor)) { streak++; cursor = addDays(cursor, -1); }
    return streak;
  }
  function longestStreak(checks) {
    const days = Array.from(new Set(checks)).sort();
    let best = 0, run = 0, prev = null;
    for (const d of days) {
      run = (prev && addDays(prev, 1) === d) ? run + 1 : 1;
      if (run > best) best = run;
      prev = d;
    }
    return best;
  }
  function completion(checks, todayStr, window) {
    if (!window || window < 1) return 0;
    const set = new Set(checks);
    let done = 0;
    for (let i = 0; i < window; i++) if (set.has(addDays(todayStr, -i))) done++;
    return done / window;
  }
  function serialize(state) { return JSON.stringify(state); }
  function cleanDates(arr) {
    if (!Array.isArray(arr)) return [];
    return Array.from(new Set(arr.filter(isValidDay))).sort();
  }
  function cleanHabit(h, fallbackId) {
    const days = Array.isArray(h.days) ? Array.from(new Set(h.days.filter(d => Number.isInteger(d) && d >= 0 && d <= 6))).sort() : [];
    const notes = {};
    if (h.notes && typeof h.notes === 'object') {
      for (const k of Object.keys(h.notes)) if (isValidDay(k) && typeof h.notes[k] === 'string' && h.notes[k].trim()) notes[k] = h.notes[k].slice(0, 500);
    }
    return {
      id: Number.isInteger(h.id) && h.id > 0 ? h.id : fallbackId,
      name: String(h.name).trim().slice(0, 80),
      checks: cleanDates(h.checks),
      freezes: cleanDates(h.freezes),
      days,
      notes,
      color: typeof h.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(h.color) ? h.color : '#ffea00',
      kind: h.kind === 'quit' ? 'quit' : 'build',
      reminder: typeof h.reminder === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.reminder) ? h.reminder : '',
      archived: !!h.archived,
      created: isValidDay(h.created) ? h.created : null
    };
  }
  function deserialize(json) {
    try {
      const s = JSON.parse(json);
      if (!s || !Array.isArray(s.habits)) return { habits: [] };
      const seen = new Set(); const out = [];
      s.habits.forEach((h, i) => {
        if (!h || typeof h.name !== 'string' || !h.name.trim() || !Array.isArray(h.checks)) return;
        const c = cleanHabit(h, i + 1);
        if (seen.has(c.id)) c.id = Math.max(...seen) + 1;
        seen.add(c.id); out.push(c);
      });
      return { habits: out };
    } catch (e) { return { habits: [] }; }
  }
  function lastNDays(todayStr, n) { const out = []; for (let i = n - 1; i >= 0; i--) out.push(addDays(todayStr, -i)); return out; }
  /* Fraction of a calendar month checked. Denominator is the days that
     have actually elapsed in that month (full month for past months,
     up to today for the current month, 0 for future months) and uses
     the real number of days in the month. */
  function monthCompletion(checks, yyyyMm, todayStr) {
    const set = new Set(checks);
    const dim = daysInMonth(yyyyMm);
    let total = 0, done = 0;
    for (let d = 1; d <= dim; d++) {
      const ds = yyyyMm + '-' + String(d).padStart(2, '0');
      if (ds > todayStr) break;
      total++; if (set.has(ds)) done++;
    }
    return total ? done / total : 0;
  }
  function currentStreakWithFreezes(checks, freezes, todayStr) {
    const set = new Set([].concat(checks || [], freezes || []));
    let cursor = null;
    if (set.has(todayStr)) cursor = todayStr;
    else if (set.has(addDays(todayStr, -1))) cursor = addDays(todayStr, -1);
    if (!cursor) return 0;
    let streak = 0; while (set.has(cursor)) { streak++; cursor = addDays(cursor, -1); }
    return streak;
  }
  function longestStreakWithFreezes(checks, freezes) {
    return longestStreak([].concat(checks || [], freezes || []));
  }
  /* Longest run of consecutive DUE days done (checks or freezes),
     ignoring rest days. Unlike longestStreakWithFreezes (calendar
     days), this agrees with scheduledStreak for weekday habits:
     a perfect Mon/Wed/Fri habit has best 3, not 1. */
  function longestScheduledStreak(habit) {
    const set = new Set([].concat(habit.checks || [], habit.freezes || []));
    const done = Array.from(set).filter(d => isScheduled(habit, d)).sort();
    if (!done.length) return 0;
    let best = 0, run = 0;
    for (let d = done[0]; d <= done[done.length - 1]; d = addDays(d, 1)) {
      if (!isScheduled(habit, d)) continue;
      if (set.has(d)) { run++; if (run > best) best = run; } else run = 0;
    }
    return best;
  }
  /* Schedules: habit.days = weekday numbers the habit is due on;
     an empty list means every day (the original behaviour). */
  function isScheduled(habit, date) {
    if (!habit || !Array.isArray(habit.days) || !habit.days.length) return true;
    return habit.days.indexOf(weekdayOf(date)) !== -1;
  }
  function scheduledCompletion(habit, todayStr, window) {
    if (!window || window < 1) return 0;
    const set = new Set([].concat(habit.checks || [], habit.freezes || []));
    let due = 0, done = 0;
    for (let i = 0; i < window; i++) {
      const d = addDays(todayStr, -i);
      if (!isScheduled(habit, d)) continue;
      due++; if (set.has(d)) done++;
    }
    return due ? done / due : 0;
  }
  /* Streak over scheduled days only: unscheduled days neither build
     nor break the run. Today not yet done keeps the streak alive. */
  function scheduledStreak(habit, todayStr) {
    const set = new Set([].concat(habit.checks || [], habit.freezes || []));
    let streak = 0;
    for (let i = 0; i < 3660; i++) {
      const d = addDays(todayStr, -i);
      if (!isScheduled(habit, d)) continue;
      if (set.has(d)) { streak++; continue; }
      if (i === 0) continue; // today due but not done yet — streak still alive
      break; // a past due day was missed
    }
    return streak;
  }
  /* Habit strength 0–100: share of due days done over the last 30 days,
     so one miss dents the score instead of wiping it (Loop-style idea,
     original maths). */
  function strengthScore(habit, todayStr) {
    return Math.round(scheduledCompletion(habit, todayStr, 30) * 100);
  }
  function dayOfWeekStats(habit, todayStr, window) {
    const set = new Set(habit.checks || []);
    const due = [0, 0, 0, 0, 0, 0, 0], done = [0, 0, 0, 0, 0, 0, 0];
    const w = window && window > 0 ? window : 84;
    for (let i = 0; i < w; i++) {
      const d = addDays(todayStr, -i);
      if (!isScheduled(habit, d)) continue;
      const wd = weekdayOf(d); due[wd]++; if (set.has(d)) done[wd]++;
    }
    return due.map((t, i) => ({ weekday: i, due: t, done: done[i], rate: t ? done[i] / t : null }));
  }
  function toCSV(state) {
    const escCsv = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['habit', 'date', 'done', 'freeze', 'note'].join(',')];
    (state.habits || []).forEach(h => {
      const dates = Array.from(new Set([].concat(h.checks || [], h.freezes || [], Object.keys(h.notes || {})))).sort();
      dates.forEach(d => rows.push([escCsv(h.name), d, (h.checks || []).indexOf(d) !== -1 ? 1 : 0, (h.freezes || []).indexOf(d) !== -1 ? 1 : 0, escCsv((h.notes || {})[d] || '')].join(',')));
    });
    return rows.join('\n');
  }
  function milestone(streak) {
    const marks = [365, 180, 100, 90, 60, 30, 21, 14, 7];
    for (const m of marks) if (streak >= m) return m;
    return 0;
  }
  return { addDays, today, isValidDay, weekdayOf, daysInMonth, toggleCheck, isChecked, currentStreak, longestStreak, completion, lastNDays, monthCompletion, currentStreakWithFreezes, longestStreakWithFreezes, longestScheduledStreak, isScheduled, scheduledCompletion, scheduledStreak, strengthScore, dayOfWeekStats, toCSV, milestone, serialize, deserialize };
});
