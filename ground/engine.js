// Ground's math: which blocks a day has, how each one went, and what to suggest changing.
// Pure: state and dates in, plain values out. Nothing here touches the screen or saves anything.
//
// Dates are 'YYYY-MM-DD', times are 'HH:MM', and `now` is { date, m } with m = minutes since midnight.
// Weekdays count from Monday = 0. Your own schedule never lives in this repo: it's a plan file you
// load on the phone (see README.md for its shape).

export const KINDS = {
  routine: { name: 'Routine', c: '#54b98a', later: '#295342' },
  study:   { name: 'Study',   c: '#2f9fd0', later: '#1b485a' },
  school:  { name: 'School',  c: '#7087e6', later: '#38426d' },
  work:    { name: 'Work',    c: '#ea644b', later: '#6a3328' },
  hobbies: { name: 'Hobbies', c: '#b37ae0', later: '#543c69' },
  friends: { name: 'Friends', c: '#f0988a', later: '#6b4740' },
  chores:  { name: 'Chores',  c: '#f0c443', later: '#6b5a28' },
  free:    { name: 'Free',    c: '#97a2e0', later: '#2c3350' },
};
export const REASONS = ['Too tired', 'Wrong time of day', 'Ran out of time', 'Something better', 'Just didn’t'];

/* ---------- dates and times ---------- */
const utc = d => { const [y, m, n] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, n)); };
export const add = (d, n) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const weekday = d => (utc(d).getUTCDay() + 6) % 7;
export const weekStart = d => add(d, -weekday(d));
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const mins = t => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
export const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
/** 450 → "7:30", 960 → "4" */
export const clock = m => { const h = Math.floor(m / 60) % 24; return (h % 12 || 12) + (m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''); };
/** Quarter hours, written the short way: 14.25 → "14¼" */
export const quarters = h => { const f = ['', '¼', '½', '¾'][Math.round(h % 1 * 4) % 4], w = Math.floor(h + 0.124); return (w || !f ? w : '') + f; };
export const span = b => clock(b.a) + ' to ' + clock(b.b);
/** 195 → "3¼ h", 45 → "45 min" */
export function lasts(min) {
  if (min < 60) return min + ' min';
  const q = min % 60, f = { 0: '', 15: '¼', 30: '½', 45: '¾' }[q];
  return f === undefined ? Math.floor(min / 60) + ' h ' + q : Math.floor(min / 60) + f + ' h';
}

/* ---------- state ---------- */
export const empty = () => ({ v: 1, plan: null, log: [], changes: [], ticks: {}, habit: { level: 0, since: null }, rough: {}, snooze: {} });

/** What's wrong with a plan file, in plain words. An empty list means it's fine. */
export function planProblems(p) {
  const bad = [], date = /^\d{4}-\d{2}-\d{2}$/, time = /^\d{2}:\d{2}$/;
  if (!p || typeof p !== 'object') return ['This isn’t a plan file.'];
  if (!date.test(p.from) || !date.test(p.to)) bad.push('It needs a start and an end date.');
  if (!Array.isArray(p.blocks) || !p.blocks.length) bad.push('It has no blocks.');
  const ids = new Set();
  for (const b of [...(Array.isArray(p.blocks) ? p.blocks : []), ...(p.once || [])]) {
    const n = b.label || b.id || 'A block';
    if (!b.id) bad.push(n + ' has no id.');
    if (!KINDS[b.kind]) bad.push(n + ' has a kind Ground doesn’t know: ' + b.kind + '.');
    if (!time.test(b.from) || !time.test(b.to) || mins(b.from) >= mins(b.to)) bad.push(n + ' has times that don’t work.');
    if (!b.date && !(Array.isArray(b.days) && b.days.length)) bad.push(n + ' has no days.');
    if (!b.date) { if (ids.has(b.id)) bad.push('Two blocks share the id ' + b.id + '.'); ids.add(b.id); }
  }
  return bad;
}

/** A weekly block as it stands on a date, after any changes you accepted. */
function asOf(state, b, date) {
  const c = state.changes.filter(x => x.block === b.id && x.start <= date).pop();
  return c ? { ...b, days: c.days, from: c.from, to: c.to } : b;
}

/** Every block on a date, in time order. `dropped` marks what a rough week lets go. */
export function blocksOn(state, date) {
  const p = state.plan;
  if (!p || date < p.from || date > p.to) return [];
  const off = new Set((p.off || []).filter(o => o.date === date).map(o => o.id)), rough = !!state.rough[weekStart(date)];
  const weekly = p.blocks.map(b => asOf(state, b, date)).filter(b => b.days.includes(weekday(date)) && !off.has(b.id) && (!b.start || date >= b.start) && (!b.end || date <= b.end));
  const once = (p.once || []).filter(b => b.date === date);
  return [...weekly, ...once].map(b => {
    const a = mins(b.from), z = mins(b.to);
    return { ...b, key: b.as || b.id, date, a, b: z, min: z - a, auto: !!b.auto || b.kind === 'free', dropped: rough && b.bedrock === false };
  }).sort((x, y) => x.a - y.a);
}

/* ---------- how it went ---------- */
const seen = new WeakMap();
/** The last word on each block: Map of "date|key" → entry. A cleared entry counts as none. */
export function entries(state) {
  let m = seen.get(state.log);
  if (!m) {
    m = new Map();
    for (const e of state.log) { const k = e.date + '|' + e.key; if (e.amt === null) m.delete(k); else m.set(k, e); }
    seen.set(state.log, m);
  }
  return m;
}
export const entryFor = (state, o) => entries(state).get(o.date + '|' + o.key) || null;

/**
 * How a block stands: { s, amt }.
 *   done    you did some or all of it (amt 0 to 1)     grass   skipped
 *   now     you're in it                                later   hasn't started
 *   ask     it ended and you haven't said               dropped let go for a rough week
 * Work, school and free time are taken as done unless you say otherwise: nobody should have to
 * report a shift they obviously worked.
 */
export function status(state, o, now) {
  const e = entryFor(state, o);
  if (e) return e.amt > 0 ? { s: 'done', amt: e.amt, inner: e.inner || 0 } : { s: 'grass', amt: 0, why: e.why || '' };
  if (o.dropped) return { s: 'dropped', amt: 0 };
  const started = o.date < now.date || (o.date === now.date && now.m >= o.a), ended = o.date < now.date || (o.date === now.date && now.m >= o.b);
  if (!started) return { s: 'later', amt: 0 };
  if (!ended) return { s: 'now', amt: (now.m - o.a) / o.min };
  return o.auto ? { s: 'done', amt: 1, auto: true, inner: 0 } : { s: 'ask', amt: 0 };
}

/** The last few times you answered for this block, newest first. */
export function history(state, key, before, n = 5) {
  const out = [], p = state.plan;
  for (let d = add(before, -1); p && d >= p.from && out.length < n; d = add(d, -1)) {
    const o = blocksOn(state, d).find(x => x.key === key), e = o && entryFor(state, o);
    if (e) out.push({ date: d, amt: e.amt, why: e.why || '' });
  }
  return out;
}

/** Blocks on a date that ended without an answer. */
export const unanswered = (state, date, now) => blocksOn(state, date).filter(o => status(state, o, now).s === 'ask');

/** What the Now screen should be about. */
export function nowView(state, now) {
  const p = state.plan;
  if (!p) return { mode: 'empty' };
  if (now.date < p.from) return { mode: 'before', from: p.from };
  if (now.date > p.to) return { mode: 'after' };
  const today = blocksOn(state, now.date).filter(o => !o.dropped);
  const cur = today.filter(o => o.a <= now.m && now.m < o.b).pop() || null;
  const next = today.find(o => o.a > now.m) || null;
  const ask = unanswered(state, now.date, now).pop() || null;
  const open = today.filter(o => o.kind !== 'free' && ['now', 'later'].includes(status(state, o, now).s));
  if (now.m >= 22 * 60 || now.m < 5 * 60 || (!open.length && !ask)) return { mode: 'chillin', ask };
  if (cur && status(state, cur, now).s === 'now') return { mode: 'block', cur, st: status(state, cur, now), next, ask };
  return { mode: 'open', cur, next, ask };
}

/* ---------- study ---------- */
/** Study hours in the week that starts on `ws`: study blocks, plus study you fit into school gaps. */
export function studyHours(state, ws, now) {
  let min = 0;
  for (let i = 0; i < 7; i++) for (const o of blocksOn(state, add(ws, i))) {
    const st = status(state, o, now);
    if (st.s !== 'done') continue;
    if (o.kind === 'study') min += o.min * st.amt;
    min += (st.inner || 0) * 60;
  }
  return Math.round(min / 15) / 4;
}
/** The last few finished weeks of the term, and whether the latest two both came in low. */
export function studyCheck(state, now) {
  const g = (state.plan && state.plan.study) || null;
  if (!g) return null;
  const weeks = [], first = weekStart(g.from || state.plan.from);
  for (let ws = first, i = 1; add(ws, 6) < now.date; ws = add(ws, 7), i++) weeks.push({ n: i, ws, h: studyHours(state, ws, now) });
  const last = weeks.slice(-3), two = weeks.slice(-2);
  return { want: g.want, low: g.low, weeks: last, thin: two.length === 2 && two.every(w => w.h < g.low) };
}

/* ---------- the habit that grows ---------- */
export function habitView(state, now) {
  const h = state.plan && state.plan.habit;
  if (!h) return null;
  const since = state.habit.since || state.plan.from, days = [];
  for (let i = 13; i >= 0; i--) {
    const date = add(now.date, -i), k = date + '|' + h.block, e = entries(state).get(k);
    days.push({ date, on: date >= since && ((state.ticks[k] || []).includes('habit') || !!(e && e.amt === 1)), before: date < since });
  }
  const count = days.filter(d => d.on).length, level = Math.min(state.habit.level, h.steps.length - 1);
  return { ...h, level, size: h.steps[level], next: h.steps[level + 1] || null, days, count, need: 10, ready: count >= 10 && level < h.steps.length - 1 };
}
export const habitText = (h, n = h.size) => h.name + ', ' + n + ' ' + h.unit + (n === 1 ? '' : 's');

/** A block's own checklist for the day, with the habit written at today's size. */
export function stepsFor(state, o, now) {
  const h = habitView(state, now);
  return (o.steps || []).map((s, i) => typeof s === 'string' ? { id: 's' + i, text: s } : { ...s, id: s.habit ? 'habit' : 's' + i, text: s.habit && h ? habitText(h) : s.text })
    .filter(s => !s.days || s.days.includes(weekday(o.date)));
}

/* ---------- learning ---------- */
/** The free slot nearest the old time on the same day, or null. Travel time counts as busy. */
export function freeSlot(state, o, len) {
  const busy = blocksOn(state, o.date).filter(x => x.key !== o.key && x.kind !== 'free').map(x => [x.leave ? mins(x.leave) : x.a, x.home ? mins(x.home) : x.b]);
  let best = null;
  for (let a = 7.5 * 60; a + len <= 21.5 * 60; a += 15) {
    if (Math.abs(a - o.a) < 45 || busy.some(([x, y]) => a < y && a + len > x)) continue;
    if (best === null || Math.abs(a - o.a) < Math.abs(best - o.a)) best = a;
  }
  return best;
}

/**
 * One fix for each block that isn't working. Simple on purpose: skipped at least 3 of the last 5
 * times (and 60% overall) means try something smaller, or another time if that's what you told it.
 * Only looks at answers since the last change, so a change gets a fair run before it's judged.
 */
export function suggestions(state, now) {
  const p = state.plan, out = [];
  if (!p) return out;
  for (const raw of p.blocks) {
    const b = asOf(state, raw, now.date);
    if (b.auto || b.kind === 'free' || b.fixed || b.days.length > 3 || (state.snooze[b.id] || '') > now.date) continue;
    const changed = (state.changes.filter(c => c.block === b.id).pop() || {}).start || p.from;
    const h = history(state, b.id, add(now.date, 1)).filter(x => x.date >= changed), skips = h.filter(x => x.amt === 0);
    if (h.length < 3 || skips.length < 3 || skips.length / h.length < 0.6) continue;
    const tally = {}; for (const x of skips) if (x.why) tally[x.why] = (tally[x.why] || 0) + 1;
    const why = Object.keys(tally).sort((x, y) => tally[y] - tally[x])[0] || '';
    const len = mins(b.to) - mins(b.from), half = Math.max(15, Math.round(len / 30) * 15);
    let next = { days: b.days, from: b.from, to: hhmm(mins(b.from) + half) }, how = 'Half as long';
    if (why === 'Wrong time of day' && b.days.length === 1) {
      const day = add(weekStart(add(now.date, 7)), b.days[0]), o = { key: b.id, date: day, a: mins(b.from) };
      const full = freeSlot(state, o, len), short = full === null ? freeSlot(state, o, half) : null;
      if (full !== null) { next = { days: b.days, from: hhmm(full), to: hhmm(full + len) }; how = 'Same length, new time'; }
      else if (short !== null) { next = { days: b.days, from: hhmm(short), to: hhmm(short + half) }; how = 'New time, half as long'; }
    }
    if (len <= 15 && how === 'Half as long') continue;
    out.push({ block: b.id, label: b.label, kind: b.kind, days: b.days, from: b.from, to: b.to, next, how, why, skipped: skips.length, of: h.length, history: h });
  }
  return out;
}

/** The weeks of the plan, first to last, each as its Monday. */
export function weeksOf(plan) {
  const out = [];
  for (let w = weekStart(plan.from); w <= plan.to; w = add(w, 7)) out.push(w);
  return out;
}

/** Put a backup's answers together with what's here: nothing is lost and nothing doubles. */
export function merge(here, file) {
  const ids = new Set(here.log.map(e => e.id)), cid = new Set(here.changes.map(c => c.id));
  return {
    ...here, plan: file.plan || here.plan,
    log: [...here.log, ...(file.log || []).filter(e => !ids.has(e.id))].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
    changes: [...here.changes, ...(file.changes || []).filter(c => !cid.has(c.id))].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)),
    ticks: { ...(file.ticks || {}), ...here.ticks }, rough: { ...(file.rough || {}), ...here.rough }, snooze: { ...(file.snooze || {}), ...here.snooze },
    habit: (file.habit && file.habit.level > here.habit.level) ? file.habit : here.habit,
  };
}
