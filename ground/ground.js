// Ground's screens. The math is in engine.js; this file draws it and saves what you tap.
// Everything you enter stays on this phone (localStorage, under one key).

import * as E from './engine.js';

const { KINDS, REASONS } = E;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const short = d => MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8);

/* ---------- the clock ----------
   ?on=2027-01-26&at=9:40 pretends it's that moment and uses a separate practice copy of your data,
   so trying things out never touches the real record. */
const q = new URLSearchParams(location.search), pretend = q.has('on') || q.has('at');
const KEY = pretend ? 'ground.practice' : 'ground.v1';
const two = n => String(n).padStart(2, '0');
function now() {
  const d = new Date(), date = q.get('on') || d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  return { date, m: q.has('at') ? E.mins(q.get('at')) : d.getHours() * 60 + d.getMinutes() };
}

/* ---------- saving ---------- */
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let S = { ...E.empty(), ...(read(KEY) || (pretend && read('ground.v1')) || {}) };
function save(next) {
  S = { ...S, ...next };
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch { say('Couldn’t save. Your phone may be out of space.'); }
}
let last = 0;
const stamp = () => { last = Math.max(Date.now(), last + 1); return last.toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 6); };
/** Record how a block went. Nothing is overwritten: the newest answer wins, and undo is one more entry. */
function answer(o, amt, extra = {}) {
  const before = E.entryFor(S, o);
  save({ log: [...S.log, { id: stamp(), at: new Date().toISOString(), date: o.date, key: o.key, amt, ...extra }] });
  buzz(amt ? [12, 40, 24] : 14);
  return () => save({ log: [...S.log, before ? { ...before, id: stamp() } : { id: stamp(), at: new Date().toISOString(), date: o.date, key: o.key, amt: null }] });
}
const buzz = p => { try { navigator.vibrate?.(p); } catch {} };
let toastT;
function say(text, undo) {
  const t = $('toast'); t.innerHTML = esc(text) + (undo ? '<button>Undo</button>' : ''); t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { undo(); t.hidden = true; draw(); };
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 5000);
}

/* ---------- where you are ---------- */
let V = { at: 'now' }, happy = 0;
// The phone's back button always leads to Now, and only leaves the app from there.
const show = (at, more = {}) => {
  const was = V.at; V = { at, ...more };
  if (at !== 'now' && was === 'now') history.pushState({ deep: 1 }, '');
  if (at === 'now' && was !== 'now' && history.state?.deep) { history.back(); return; }
  draw();
};
addEventListener('popstate', () => { V = { at: 'now' }; $('sheet').close(); draw(); });
const block = (date, key) => E.blocksOn(S, date).find(o => o.key === key);

/* ---------- pieces ---------- */
const EYES = {
  walk: '<ellipse cx="-10" cy="-72" rx="12" ry="19" fill="#182a2c"/><ellipse cx="50" cy="-72" rx="12" ry="19" fill="#182a2c"/><circle cx="-14" cy="-80" r="4.4" fill="#fffaf0"/><circle cx="46" cy="-80" r="4.4" fill="#fffaf0"/>',
  happy: '<path d="M-23-64C-18-82-2-82 3-64M37-64C42-82 58-82 63-64" fill="none" stroke="#182a2c" stroke-width="8" stroke-linecap="round"/>',
  sleep: '<path d="M-22-66H2M38-66H62" stroke="#182a2c" stroke-width="8" stroke-linecap="round"/>',
};
const hiker = (mood, style = '') => `<svg class="hk ${mood}" style="${style}" viewBox="-122 -140 222 142" aria-hidden="true"><ellipse cx="-6" cy="0" rx="96" ry="6" fill="#081213" opacity=".3"/><g class="all"><ellipse cx="-26" cy="-3" rx="16" ry="8" fill="#a89a80"/><ellipse cx="38" cy="-3" rx="16" ry="8" fill="#a89a80"/><use href="#hk-pack"/><use href="#hk-body"/><g class="eyes">${EYES[mood]}</g><path d="${mood === 'happy' ? 'M11-54C15-47 25-47 29-54' : 'M13-54H27'}" fill="none" stroke="#182a2c" stroke-width="5" stroke-linecap="round"/></g></svg>`;
const mood = () => Date.now() < happy ? 'happy' : 'walk';
const paint = k => { const r = document.documentElement.style; r.setProperty('--k', KINDS[k].c); r.setProperty('--later', KINDS[k].later); };

// The sky through the day. Sunrise and sunset are close enough for a northern winter and spring.
const SUN = [[465, 1010], [430, 1050], [440, 1160], [385, 1200], [340, 1235], [325, 1260], [335, 1255], [365, 1215], [400, 1160], [440, 1105], [430, 1000], [465, 985]];
const LOOK = { night: ['#111a1d', '#17262a', '#1b2e32'], low: ['#243f45', '#35565a', '#294a4e'], day: ['#1d3a3d', '#2a5154', '#234548'], dusk: ['#352f40', '#45404f', '#363446'] };
function sky(n) {
  const [up, down] = SUN[+n.date.slice(5, 7) - 1], t = n.m, mix = (a, b, f) => a.map((c, i) => `color-mix(in srgb,${c},${b[i]} ${Math.round(Math.min(1, Math.max(0, f)) * 100)}%)`);
  const col = t < up - 50 ? LOOK.night : t < up + 20 ? mix(LOOK.night, LOOK.low, (t - up + 50) / 70) : t < up + 120 ? mix(LOOK.low, LOOK.day, (t - up - 20) / 100)
    : t < down - 60 ? LOOK.day : t < down + 10 ? mix(LOOK.day, LOOK.dusk, (t - down + 60) / 70) : mix(LOOK.dusk, LOOK.night, (t - down - 10) / 80);
  const r = document.documentElement.style; ['--sky', '--h1', '--h2'].forEach((v, i) => r.setProperty(v, col[i]));
  const isDay = t > up && t < down, f = isDay ? (t - up) / (down - up) : ((t - down + 1440) % 1440) / ((up - down + 1440) % 1440);
  const edge = isDay && (f < .14 || f > .86), dark = t < up - 30 || t > down + 40;
  const stars = dark ? [[12, 48], [30, 56], [46, 44], [72, 88], [62, 60], [22, 38], [92, 78], [84, 58]].map(([x, y]) => `<i class="star" style="left:${x}%;bottom:${y}%"></i>`).join('') : '';
  return `${stars}<div class="orb ${isDay ? (edge ? 'sun' : 'high') : 'moon'}" style="left:${Math.round(56 + f * 30)}%;bottom:${Math.round(128 + Math.sin(f * Math.PI) * 70)}px"></div>
<svg class="hills" viewBox="0 0 390 230" preserveAspectRatio="none" aria-hidden="true"><path d="M0 90C60 42 110 60 160 28C214-6 262 60 310 36C346 18 372 32 390 22V230H0Z" fill="var(--h1)"/><path d="M0 144C50 106 96 132 150 102C210 70 250 128 306 106C344 92 370 104 390 96V230H0Z" fill="var(--h2)"/></svg>`;
}
const nav = at => `<nav aria-label="Main">${[['now', 'Now'], ['day', 'Day'], ['week', 'Week'], ['term', 'Term']].map(([k, t]) => `<button data-act="go" data-to="${k}"${k === at ? ' aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`;
const fillFor = st => st.s === 'done' ? `linear-gradient(90deg,VAR 0 ${st.amt * 100}%,#22382b ${st.amt * 100}%)` : '';
/** One block as a coloured piece of ground, for the strips. */
function seg(o, n, left, width, label) {
  const st = E.status(S, o, n), k = KINDS[o.kind];
  const bg = st.s === 'done' ? fillFor(st).replace('VAR', k.c) : st.s === 'grass' ? '#22382b' : st.s === 'now' ? `linear-gradient(90deg,${k.c} 0 ${st.amt * 100}%,${k.later} ${st.amt * 100}%)` : st.s === 'dropped' ? 'transparent' : k.later;
  const edge = st.s === 'dropped' ? 'outline:2px dashed #3b4d4b;outline-offset:-3px;' : st.s === 'ask' ? `outline:2px dotted ${k.c};outline-offset:-3px;` : '';
  return `<i style="left:${left.toFixed(2)}%;width:${width.toFixed(2)}%;background:${bg};${edge}color:${st.s === 'done' && st.amt >= .75 ? '#0e1c20' : '#f3ecdc'}">${label ? esc(label) : ''}</i>`;
}
const pct = m => (m - 360) / 9.6;   // 6am to 10pm across the width

/* ---------- now ---------- */
function drawNow() {
  const n = now(), v = E.nowView(S, n);
  if (v.mode === 'empty') return drawSetup();
  if (v.mode === 'chillin') return drawNight(v, n);
  if (v.mode === 'before' || v.mode === 'after') { paint('routine');
    return `<section class="screen"><div class="sky fill"><div class="top"><h1>${v.mode === 'before' ? 'Rest up' : 'You made it'}</h1><p>${v.mode === 'before' ? 'Your first day is ' + short(v.from) + '.' : 'That’s the whole plan walked.'}</p></div>${sky(n)}</div><div class="land"><div class="stack"><div class="lay today">${hiker('walk', 'left:34%')}</div><div class="rock"></div></div></div>${nav('now')}</section>`; }
  const o = v.cur, next = v.next, blocks = E.blocksOn(S, n.date).filter(x => !x.dropped);
  const nextLine = next ? `${next.leave && E.mins(next.leave) > n.m ? 'Leave at ' + E.clock(E.mins(next.leave)) + ' for ' + esc(next.label) : 'Next is ' + esc(next.label) + ' at ' + E.clock(next.a)}` : 'That’s the last one';
  const ask = v.ask ? `<div class="ask"><h2>How was ${esc(v.ask.label)}, ${E.span(v.ask)}?</h2><div><button data-act="quick" data-date="${v.ask.date}" data-key="${esc(v.ask.key)}">Did it</button><button data-act="finish" data-date="${v.ask.date}" data-key="${esc(v.ask.key)}">Some of it</button><button data-act="skip" data-date="${v.ask.date}" data-key="${esc(v.ask.key)}">Skipped</button></div></div>` : '';
  if (v.mode === 'open') {
    paint(o ? o.kind : next ? next.kind : 'routine');
    const st = o ? E.status(S, o, n) : null;
    return `<section class="screen"><div class="sky fill"><div class="top"><h1>${o ? (st.s === 'grass' ? 'Skipped' : 'Done') : 'Open'}</h1><p>${nextLine}</p></div>${ask}${sky(n)}</div>
<div class="land"><div class="stack"><div class="lay today ${st && st.s === 'grass' ? 'grass' : ''}" style="${o ? '' : 'background:#25302f'}">${o && st.s === 'done' ? `<span class="on" style="width:${st.amt * 100}%"></span><b>${esc(o.label)}</b>` : st ? `<b>${esc(o.label)}</b>` : ''}${hiker(mood(), 'left:44%')}</div><div class="rock"></div></div></div>
<div class="acts"><button class="alt" style="flex:1" data-act="go" data-to="day">See the whole day</button></div>${nav('now')}</section>`;
  }
  paint(o.kind);
  const at = Math.round(v.st.amt * 100), i = blocks.findIndex(x => x.key === o.key && x.a === o.a), prev = blocks[i - 1], steps = E.stepsFor(S, o, n), ticks = S.ticks[o.date + '|' + o.key] || [];
  const left = o.b - n.m, yesterday = o.kind === 'routine' && n.m < 720 ? E.unanswered(S, E.add(n.date, -1), n).length : 0;
  let layers;
  if (steps.length) layers = steps.map((s, j) => `<button class="lay step" data-act="tick" data-id="${s.id}" data-date="${o.date}" data-key="${esc(o.key)}" aria-pressed="${ticks.includes(s.id)}">${j ? '' : hiker(mood(), `left:${Math.min(90, Math.max(15, ticks.length / steps.length * 100))}%`)}<b>${esc(s.text)}</b><svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true"><path d="M2 8.5L7.5 14L18 2" fill="none" stroke="#0e1c20" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`).join('');
  else {
    const past = E.history(S, o.key, o.date, 4);
    layers = `<div class="lay today"><span class="on" style="width:${at}%"></span><b style="${at < 24 ? 'color:var(--bone);margin-left:' + at + '%' : ''}">Today</b>${hiker(mood(), `left:${Math.min(90, Math.max(13, at))}%`)}</div>` +
      past.map(p => p.amt === 0 ? `<div class="lay grass"><b>${short(p.date)}</b></div>` : `<div class="lay ${p.amt < 1 ? 'part' : ''}">${p.amt < 1 ? `<span class="on" style="width:${p.amt * 100}%"></span>` : ''}<b>${short(p.date)}</b></div>`).join('');
  }
  return `<section class="screen"><div class="sky fill"><div class="top"><h1>${esc(o.label)}</h1><p>${left < 60 ? left + ' min' : E.lasts(Math.round(left / 5) * 5)} left, until ${E.clock(o.b)}</p>${o.note && !steps.length ? `<p class="dim" style="font-size:16px;margin-top:4px">${esc(o.note)}</p>` : ''}${yesterday ? `<button class="quiet" style="color:var(--bone);text-decoration:underline" data-act="day" data-date="${E.add(n.date, -1)}">${yesterday} left from yesterday</button>` : ''}</div>${ask}${sky(n)}</div>
<div class="land">${prev ? `<div class="side" style="background:${E.status(S, prev, n).s === 'done' ? KINDS[prev.kind].c : '#22382b'}"></div>` : ''}<div class="stack">${layers}<div class="rock"></div></div>${next ? `<div class="side r" style="background:${KINDS[next.kind].later}"></div>` : ''}</div>
<div class="acts">${o.auto ? (o.kind === 'free' ? '' : `<button class="alt" style="flex:1" data-act="skip" data-date="${o.date}" data-key="${esc(o.key)}">Not today</button>`) + (o.inner ? `<button class="alt" style="flex:1" data-act="finish" data-date="${o.date}" data-key="${esc(o.key)}">Add study</button>` : '')
    : `<button class="go" data-act="finish" data-date="${o.date}" data-key="${esc(o.key)}">Finish</button><button class="alt" data-act="skip" data-date="${o.date}" data-key="${esc(o.key)}">Skip</button>`}</div>${nav('now')}</section>`;
}
function drawNight(v, n) {
  paint('routine');
  const wake = E.blocksOn(S, E.add(n.date, n.m < 300 ? 0 : 1)).filter(o => !o.dropped), first = wake[0], big = wake.find(o => ['work', 'school', 'friends'].includes(o.kind)) || wake.find(o => o.kind !== 'routine');
  const rows = [0, 1, 2].map(i => E.add(n.date, -i - (n.m < 300 ? 1 : 0))).filter(d => d >= S.plan.from);
  return `<section class="screen"><div class="sky fill"><div class="top"><h1 style="font-size:52px">You’re chillin</h1><p class="dim">Nothing left today.${first ? ' Up at ' + E.clock(first.a) + '.' : ''}</p></div>${v.ask ? `<div class="ask"><h2>How was ${esc(v.ask.label)}?</h2><div><button data-act="quick" data-date="${v.ask.date}" data-key="${esc(v.ask.key)}">Did it</button><button data-act="skip" data-date="${v.ask.date}" data-key="${esc(v.ask.key)}">Skipped</button></div></div>` : ''}${sky(n)}${hiker(mood() === 'happy' ? 'happy' : 'sleep', 'left:30%;bottom:0;margin-bottom:-2px')}</div>
<div class="land" style="flex-direction:column">${rows.map((d, i) => `<div class="wkl" style="height:38px;opacity:${[1, .62, .36][i]}">${E.blocksOn(S, d).map(o => seg(o, n, pct(o.a), o.min / 9.6 - .5)).join('')}</div>`).join('')}<div class="rock"></div></div>
<div class="acts"><p class="dim" style="min-height:44px">${big ? 'Tomorrow: ' + esc(big.label) + ', ' + E.span(big) : ''}</p></div>${nav('now')}</section>`;
}

/* ---------- finish and skip ---------- */
function drawFinish() {
  const n = now(), o = block(V.date, V.key); if (!o) return drawNow();
  paint(o.inner ? 'study' : o.kind);
  const max = o.inner ? o.inner.max * 60 : o.min, step = max >= 120 ? 15 : 5;
  if (V.v == null) {
    const e = E.entryFor(S, o), st = E.status(S, o, n), steps = E.stepsFor(S, o, n), t = S.ticks[o.date + '|' + o.key] || [];
    const f = o.inner ? 0 : e && e.amt > 0 ? e.amt : steps.length && t.length ? t.length / steps.length : st.s === 'now' ? st.amt : 1;
    V.v = o.inner ? ((e && e.inner) || 0) * 60 : Math.min(max, Math.max(step, Math.round(f * max / step) * step));
  }
  const past = o.inner ? [] : E.history(S, o.key, o.date, 3), p = V.v / max * 100;
  return `<section class="screen"><div class="sky fill"><div class="top"><h1 style="font-size:32px">${o.inner ? 'Study in the gaps?' : 'How much did you do?'}</h1><p class="big" id="amt">${E.lasts(V.v)}</p><p>of ${o.inner ? 'up to ' : ''}${E.lasts(max)}</p></div></div>
<div style="background:var(--dirt);padding-bottom:4px"><div class="slide"><span class="on" id="fill" style="width:${p}%"></span>${hiker('walk', `left:clamp(40px,${p}%,calc(100% - 36px))`)}<input id="range" type="range" min="0" max="${max}" step="${step}" value="${V.v}" aria-label="How much you did"></div>
<div class="stack">${past.map(h => h.amt === 0 ? '<div class="lay grass" style="height:24px"></div>' : `<div class="lay ${h.amt < 1 ? 'part' : ''}" style="height:24px">${h.amt < 1 ? `<span class="on" style="width:${h.amt * 100}%"></span>` : ''}</div>`).join('')}<div class="rock"></div></div>
<p class="dim" style="padding:12px var(--gut) 0;font-size:16px">Hold the top layer and slide.</p></div>
<div class="acts"><button class="go" data-act="save">Save</button><button class="alt" data-act="back">Back</button></div></section>`;
}
function drawSkip() {
  const n = now(), o = block(V.date, V.key); if (!o) return drawNow();
  paint(o.kind);
  const next = E.blocksOn(S, n.date).find(x => !x.dropped && x.a > n.m), past = E.history(S, o.key, o.date, 2);
  return `<section class="screen"><div class="sky fill"><div class="top"><h1 style="font-size:52px">Skipped</h1><p>Nothing to catch up on.${next && o.date === n.date ? ' Next is ' + esc(next.label) + ' at ' + E.clock(next.a) + '.' : ''}</p></div>${sky(n)}</div>
<div class="land"><div class="stack" style="padding:0 var(--gut)"><div class="lay today grass">${hiker('walk', 'left:72%')}<b>${esc(o.label)}</b></div>${past.map(p => `<div class="lay ${p.amt === 0 ? 'grass' : ''}"><b>${short(p.date)}</b></div>`).join('')}<div class="rock"></div></div></div>
<div style="background:var(--dirt)"><h2 style="padding:18px var(--gut) 0">What got in the way?</h2><div class="chips">${REASONS.map(r => `<button data-act="why" data-r="${esc(r)}" aria-pressed="${V.why === r}">${esc(r)}</button>`).join('')}</div></div>
<div class="acts"><button class="go" data-act="saveSkip">Keep going</button><button class="alt" data-act="back">Back</button></div></section>`;
}

/* ---------- day ---------- */
function drawDay() {
  const n = now(), d = V.date || n.date, all = E.blocksOn(S, d), p = S.plan, asks = all.filter(o => E.status(S, o, n).s === 'ask');
  if (!p) return drawSetup();
  const live = all.find(o => d === n.date && E.status(S, o, n).s === 'now'); paint(live ? live.kind : 'routine');
  const word = st => st.s === 'done' ? (st.amt < 1 ? 'Part' : 'Done') : { grass: 'Skipped', now: 'Now', ask: 'How was it?', dropped: 'Let go' }[st.s];
  return `<section class="screen"><div class="sky scene"><div class="top"><div class="pick"><h1 style="font-size:42px">${d === n.date ? 'Today' : DAYS[E.weekday(d)]}</h1><button data-act="day" data-date="${E.add(d, -1)}" aria-label="Day before"${d <= p.from ? ' disabled' : ''}>‹</button><button data-act="day" data-date="${E.add(d, 1)}" aria-label="Day after"${d >= p.to ? ' disabled' : ''}>›</button></div><p style="margin-top:4px;font-size:16px">${d === n.date ? DAYS[E.weekday(d)] + ', ' : ''}${short(d)}</p></div>${sky(d === n.date ? n : { date: d, m: 720 })}
<div class="strip">${all.map(o => seg(o, n, pct(o.a), o.min / 9.6 - .4).replace('style="', `style="height:${o.kind === 'free' ? 46 : 74}px;`)).join('')}${d === n.date && n.m >= 360 && n.m < 1320 ? `<div style="position:absolute;left:0;right:0;bottom:74px">${hiker(mood(), `width:50px;height:40px;margin-left:-26px;left:${Math.min(95, Math.max(5, pct(n.m)))}%;bottom:0`)}</div>` : ''}</div></div>
<div class="fill scroll"><div class="rows">${all.map(o => { const st = E.status(S, o, n), k = KINDS[o.kind]; return `<button class="r ${st.s === 'now' ? 'live' : ''} ${st.s === 'dropped' ? 'gone' : ''}" data-act="open" data-date="${d}" data-key="${esc(o.key)}"><span>${E.clock(o.a)}${o.a % 60 ? '' : ':00'}</span><i style="${st.s === 'done' || st.s === 'now' ? 'background:' + k.c : st.s === 'grass' ? 'background:#2f4d3a' : 'border:3px ' + (st.s === 'ask' ? 'dotted' : 'solid') + ' ' + k.c}"></i><span>${esc(o.label)}</span><span>${word(st) || E.lasts(o.min)}</span></button>`; }).join('') || '<p class="dim" style="padding:24px 0">Nothing planned.</p>'}</div></div>
${asks.length ? `<div class="acts"><button class="go" data-act="all" data-date="${d}">${asks.length === 1 ? 'It went to plan' : 'All ' + asks.length + ' went to plan'}</button></div>` : ''}${nav('day')}</section>`;
}
function openBlock(date, key) {
  const n = now(), o = block(date, key), st = E.status(S, o, n), begun = !['later', 'dropped'].includes(st.s), ds = `data-date="${date}" data-key="${esc(key)}"`, steps = E.stepsFor(S, o, n);
  $('sheet').innerHTML = `<div class="in"><h2>${esc(o.label)}</h2><p>${E.span(o)}, ${E.lasts(o.min)}</p>${o.leave ? `<p class="dim">Leave at ${E.clock(E.mins(o.leave))}</p>` : ''}${o.note ? `<p class="dim">${esc(o.note)}</p>` : ''}${steps.length ? `<p class="dim">${steps.map(s => esc(s.text)).join(', ')}</p>` : ''}${st.why ? `<p class="dim">${esc(st.why)}</p>` : ''}
${o.kind === 'free' ? '' : begun ? `<div class="row"><button class="yes" data-act="quick" ${ds}>${o.auto ? 'It happened' : 'Did it'}</button>${o.inner || !o.auto ? `<button data-act="finish" ${ds}>${o.inner ? 'Add study' : 'Some of it'}</button>` : ''}<button data-act="skip" ${ds}>${o.auto ? 'Didn’t' : 'Skipped'}</button></div>` : `<div class="row"><button data-act="skip" ${ds}>Skip it ahead of time</button></div>`}
${E.entryFor(S, o) ? `<button class="quiet" data-act="clear" ${ds}>Clear my answer</button>` : ''}<button class="quiet" data-act="shut">Close</button></div>`;
  $('sheet').showModal();
}

/* ---------- week ---------- */
const strips = (ws, n, st = S) => [0, 1, 2, 3, 4, 5, 6].map(i => { const d = E.add(ws, i); return `<button class="wk ${d === n.date ? 't' : ''}" data-act="day" data-date="${d}"><span>${DAYS[i].slice(0, 3)}</span><div>${E.blocksOn(st, d).map(o => seg(o, n, pct(o.a), o.min / 9.6, o.min >= 210 && o.kind !== 'free' ? o.label : '')).join('')}</div></button>`; }).join('');
function drawWeek() {
  const n = now(), p = S.plan; if (!p) return drawSetup();
  const here = E.weekStart(n.date), ws = V.ws || (here < E.weekStart(p.from) ? E.weekStart(p.from) : here), mine = ws === here, tips = mine ? E.suggestions(S, n) : [], h = E.habitView(S, n), sc = E.studyCheck(S, n), g = p.study;
  paint('routine'); sky(n);
  return `<section class="screen"><div class="fill scroll"><div class="top"><div class="pick"><h1>${mine ? 'This week' : short(ws)}</h1><button data-act="week" data-ws="${E.add(ws, -7)}" aria-label="Week before"${ws <= E.weekStart(p.from) ? ' disabled' : ''}>‹</button><button data-act="week" data-ws="${E.add(ws, 7)}" aria-label="Week after"${ws >= E.weekStart(p.to) ? ' disabled' : ''}>›</button></div></div>
<div style="padding:20px 0 0 var(--gut)">${strips(ws, n)}<div class="hrs"><span style="left:0">6am</span><span style="left:37.5%;translate:-50%">noon</span><span style="left:75%;translate:-50%">6pm</span></div></div>
<div class="cards">${tips.map((t, i) => `<button class="card hot" data-act="tip" data-i="${i}"><i style="background:#22382b;border:3px solid ${KINDS[t.kind].c}"></i><span>${esc(DAYS[t.days[0]])} ${esc(t.label.toLowerCase())} isn’t sticking</span></button>`).join('')}
${mine && sc && sc.thin ? '<button class="card hot" data-act="go" data-to="study"><i style="background:#5cc3ee"></i><span>Study is running thin</span></button>' : ''}
${h && mine ? `<button class="card ${h.ready ? 'hot' : ''}" data-act="go" data-to="habit"><i style="background:#54b98a"></i><span>${h.ready ? 'Ready for ' + h.next + ' ' + esc(h.unit) + 's?' : esc(E.habitText(h))}</span></button>` : ''}
${g && ws >= E.weekStart(g.from || p.from) ? `<div class="card"><i style="background:#2f9fd0"></i><span>Study</span><em>${E.quarters(E.studyHours(S, ws, n))} of ${g.want} h</em></div>` : ''}
${mine ? `<button class="card" data-act="go" data-to="rough"><span>${S.rough[ws] ? 'Rough week is on' : 'Having a rough week?'}</span></button>` : ''}
<button class="card" data-act="go" data-to="data"><span>Your data</span></button></div></div>${nav('week')}</section>`;
}
function drawRough() {
  const n = now(), ws = E.weekStart(n.date), on = !!S.rough[ws], try_ = { ...S, rough: { ...S.rough, [ws]: true } };
  let free = 0; for (let i = 0; i < 7; i++) { const d = E.add(ws, i); if (d >= n.date) for (const o of E.blocksOn(try_, d)) if (o.dropped && (d > n.date || o.b > n.m) && !E.entryFor(S, o)) free += o.min; }
  const keep = S; S = try_; const body = strips(ws, n, try_); S = keep;
  return `<section class="screen"><div class="fill scroll"><div class="top"><h1>Just the bedrock</h1><p>Sleep, work, class, study and food stay. The rest can wait until Monday.</p></div><div style="padding:22px 0 0 var(--gut)">${body}</div><p style="padding:12px var(--gut)">${free ? 'That opens up about ' + Math.round(free / 60) + ' more hours this week.' : ''}</p></div><div class="acts"><button class="go" data-act="rough" data-on="${on ? '' : 1}">${on ? 'Back to normal' : 'Do this week'}</button><button class="alt" data-act="go" data-to="week">${on ? 'Close' : 'Not now'}</button></div></section>`;
}

/* ---------- term ---------- */
function drawTerm() {
  const n = now(), p = S.plan; if (!p) return drawSetup();
  paint('study');
  const all = E.weeksOf(p), here = E.weekStart(n.date), built = all.filter(w => w <= here).reverse(), to = all.length - built.length, LH = Math.max(14, Math.min(34, Math.floor((innerHeight - 330) / all.length)));
  return `<section class="screen"><div class="sky fill" style="display:flex;flex-direction:column"><div class="top"><h1 style="font-size:42px">The whole term</h1><p>${to > 0 ? 'Each layer is a week. ' + to + ' more to the flag.' : 'The last layer. There’s the flag.'}</p></div>
<div class="climb">${Array.from({ length: to }, (_, i) => `<div class="up" style="bottom:${(i + 1) * (LH + 3)}px"></div>`).join('')}<svg class="flag" style="bottom:${to * (LH + 3)}px" width="46" height="64" viewBox="0 0 46 64" aria-hidden="true"><path d="M3 64V3" stroke="#f3ecdc" stroke-width="4" stroke-linecap="round"/><path d="M5 4L44 15L5 28Z" fill="#ea644b"/></svg><span style="position:absolute;right:100px;bottom:${to * (LH + 3) + 10}px;font-size:15px">${short(p.to)}</span>
${hiker('walk', `width:64px;height:51px;margin-left:-32px;left:${Math.min(91, Math.max(9, (E.weekday(n.date) + Math.min(1, Math.max(0, pct(n.m) / 100))) / 7 * 100))}%;bottom:0`)}</div></div>
<div class="land" style="flex-direction:column;gap:3px">${built.map(w => `<div class="wkl" style="height:${LH}px">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = E.add(w, i); return E.blocksOn(S, d).map(o => seg(o, n, i / 7 * 100 + pct(o.a) / 7, o.min / 9.6 / 7 - .15)).join(''); }).join('')}</div>`).join('')}<div class="rock"></div></div>${nav('term')}</section>`;
}

/* ---------- what it learned ---------- */
function drawTip() {
  const n = now(), t = E.suggestions(S, n)[V.i || 0]; if (!t) return drawWeek();
  paint(t.kind);
  const a = E.mins(t.from), b = E.mins(t.to), x = E.mins(t.next.from), y = E.mins(t.next.to), lo = Math.min(a, x), hi = Math.max(b, y), W = m => 20 + (m - lo) / (hi - lo) * 80;
  const bar = (f, g, css) => `<i style="left:${W(f)}%;width:${W(g) - W(f)}%;${css}"></i>`;
  return `<section class="screen"><div class="fill scroll"><div style="background:var(--later);padding-bottom:24px"><div class="top"><h1 style="font-size:40px">${esc(DAYS[t.days[0]])} ${esc(t.label.toLowerCase())} isn’t sticking</h1><p>Skipped ${t.skipped} of the last ${t.of} times.${t.why ? ' Mostly: ' + esc(t.why.toLowerCase()) + '.' : ''}</p></div></div>
<div class="ax" style="padding-top:22px">${t.history.map(h => `<div class="hist"><span>${short(h.date)}</span>${bar(a, b, 'background:#22382b')}${h.amt ? bar(a, a + (b - a) * h.amt, 'background:var(--k)') : ''}</div>`).join('')}<div style="position:relative;height:22px;font-size:13px" class="dim"><span style="position:absolute;left:${W(a)}%">${E.clock(a)}</span><span style="position:absolute;left:${W(b)}%;translate:-100%">${E.clock(b)}</span></div>
<h2 style="margin:22px 0 12px">Try this instead</h2><div style="position:relative;height:72px"><i style="position:absolute;top:0;bottom:0;left:${W(x)}%;width:${W(y) - W(x)}%;background:var(--k)"></i></div><p style="margin-top:12px">${E.clock(x)} to ${E.clock(y)}. ${esc(t.how)}.</p></div></div>
<div class="acts"><button class="go" data-act="accept" data-i="${V.i || 0}">Try it</button><button class="alt" data-act="leave" data-i="${V.i || 0}">Leave it</button></div></section>`;
}
function drawHabit() {
  const n = now(), h = E.habitView(S, n); if (!h) return drawWeek();
  paint('routine'); const top = Math.max(...h.steps);
  return `<section class="screen"><div class="sky fill" style="display:flex;flex-direction:column"><div class="top"><h1 style="font-size:46px">${esc(h.name)},<br>${h.size} ${esc(h.unit)}${h.size === 1 ? '' : 's'}</h1><p>It grows when you’re ready, never on a schedule.</p></div><div class="stairs" style="margin-top:auto">${h.steps.map((s, i) => `<div class="${i === h.level ? 'me' : i < h.level ? 'was' : ''}" style="height:${44 + s / top * 150}px">${s}${i === h.level ? hiker(h.ready ? 'happy' : 'walk', i ? '' : 'left:64%') : ''}</div>`).join('')}</div></div>
<div style="background:var(--dirt);padding:20px var(--gut) 4px"><h2>${h.count} of the last 14 mornings</h2><div class="morn">${h.days.map(d => `<i class="${d.on ? 'on' : d.before ? 'pre' : ''}"></i>`).join('')}</div><p class="dim">${h.ready ? 'That’s ' + h.need + '. Want to step up?' : h.next ? 'At ' + h.need + ', it offers you ' + h.next + ' ' + esc(h.unit) + 's.' : 'Top step.'}</p></div>
<div class="acts">${h.ready ? `<button class="go" data-act="grow">Go to ${h.next}</button>` : ''}<button class="alt" ${h.ready ? '' : 'style="flex:1"'} data-act="go" data-to="week">${h.ready ? 'Not yet' : 'Back'}</button></div></section>`;
}
function drawStudy() {
  const n = now(), c = E.studyCheck(S, n); if (!c) return drawWeek();
  paint('study'); const max = Math.max(c.want, ...c.weeks.map(w => w.h), 1);
  return `<section class="screen"><div class="sky fill" style="display:flex;flex-direction:column"><div class="top"><h1 style="font-size:50px">Study is running thin</h1><p>Two weeks in a row under ${c.low} hours.</p></div><div class="cols" style="margin-top:auto"><u style="bottom:${c.want / max * 240}px"></u>${c.weeks.map(w => `<div style="height:${w.h / max * 240}px">${E.quarters(w.h)}</div>`).join('')}</div></div>
<div style="background:var(--dirt);padding:12px var(--gut) 0"><p class="dim" style="display:flex;gap:12px;font-size:15px">${c.weeks.map(w => `<span style="flex:1">Week ${w.n}</span>`).join('')}</p><p style="margin-top:14px">The dashed line is your ${c.want}. ${esc((S.plan.study || {}).tip || '')}</p></div>
<div class="acts"><button class="alt" style="flex:1" data-act="go" data-to="week">Back to the week</button></div></section>`;
}

/* ---------- setup and your data ---------- */
const loader = `<label class="go" style="display:flex;align-items:center;flex:none;cursor:pointer">Choose the file<input type="file" id="file" style="position:absolute;opacity:0;width:1px;height:1px"></label><p class="dim">Or paste what’s inside it:</p><textarea id="paste" aria-label="Paste your plan here"></textarea><button class="alt" data-act="paste">Use what I pasted</button><p class="err" id="err" role="alert"></p>`;
const drawSetup = () => { paint('study'); return `<section class="screen"><div class="sky fill" style="min-height:270px"><div class="top"><h1>This is Ground</h1><p>Load your week and start walking.</p></div>${sky(now())}</div><div class="land"><div class="stack"><div class="lay today">${hiker('walk', 'left:40%')}</div></div></div><div style="background:var(--dirt);padding:20px var(--gut) 24px;display:grid;gap:12px">${loader}</div></section>`; };
const drawData = () => { paint('study'); return `<section class="screen"><div class="fill scroll"><div class="top"><h1>Your data</h1><p>It lives on this phone only. If you clear Chrome’s data, it’s gone, so back it up now and then.</p></div><div style="padding:22px var(--gut);display:grid;gap:12px"><button class="go" data-act="backup">Back up</button><h2 style="margin-top:18px">Load a new plan or a backup</h2><p class="dim">Your answers are kept either way.</p>${loader}</div></div>${nav('week')}</section>`; };
function load(text) {
  const err = $('err'); let d;
  try { d = JSON.parse(text); } catch { err.textContent = 'That isn’t a Ground file. It should start with a { bracket.'; return; }
  const file = d.ground === 1 ? d.state : { plan: d }, bad = E.planProblems(file.plan);
  if (bad.length) { err.textContent = bad.slice(0, 3).join(' '); return; }
  save(E.merge(S, file)); try { navigator.storage?.persist?.(); } catch {}
  happy = Date.now() + 1400; show('now'); say('Your week is loaded');
}
async function backup() {
  const text = JSON.stringify({ ground: 1, made: new Date().toISOString(), state: S }), name = 'ground-backup-' + now().date + '.json', f = new File([text], name, { type: 'application/json' });
  try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); say('Saved to Downloads');
}

/* ---------- taps ---------- */
const VIEWS = { now: drawNow, day: drawDay, week: drawWeek, term: drawTerm, finish: drawFinish, skip: drawSkip, rough: drawRough, tip: drawTip, habit: drawHabit, study: drawStudy, data: drawData };
function draw() {
  const keep = document.querySelector('.scroll')?.scrollTop || 0, was = draw.at;
  $('app').innerHTML = (S.plan || V.at === 'now' ? VIEWS[V.at] : drawSetup)();
  const s = document.querySelector('.scroll'); if (s && was === V.at) s.scrollTop = keep;
  draw.at = V.at;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.querySelector('.sky') || document.body).backgroundColor.startsWith('rgb') ? getComputedStyle(document.querySelector('.sky') || document.body).backgroundColor : '#1d3a3d';
}
const done = (undo, text) => { happy = Date.now() + 1200; say(text, undo); const to = V.from || 'now'; show(to, V.back || {}); setTimeout(() => { if (['now', 'day'].includes(V.at) && !$('sheet').open) draw(); }, 1300); };
const enter = (at, t) => { const from = ['day'].includes(V.at) ? 'day' : 'now', back = from === 'day' ? { date: V.date } : {}; $('sheet').close(); $('toast').hidden = true; show(at, { date: t.date, key: t.key, from, back }); };
const ACT = {
  go: t => show(t.to), day: t => show('day', { date: t.date }), week: t => show('week', { ws: t.ws }),
  open: t => openBlock(t.date, t.key), shut: () => $('sheet').close(),
  finish: t => {
    const o = block(t.date, t.key), n = now(), steps = E.stepsFor(S, o, n), ticks = S.ticks[o.date + '|' + o.key] || [];
    if (steps.length && steps.every(s => ticks.includes(s.id))) { $('sheet').close(); V.back = V.at === 'day' ? { date: V.date } : {}; V.from = V.at === 'day' ? 'day' : 'now'; return done(answer(o, 1), o.label + ' done'); }
    enter('finish', t);
  },
  skip: t => enter('skip', t),
  quick: t => { const o = block(t.date, t.key); $('sheet').close(); V.from = V.at === 'day' ? 'day' : 'now'; V.back = V.at === 'day' ? { date: V.date } : {}; done(answer(o, 1, o.inner ? { inner: (E.entryFor(S, o) || {}).inner || 0 } : {}), o.label + ' done'); },
  back: () => show(V.from || 'now', V.back || {}),
  save: () => {
    const o = block(V.date, V.key); let undo;
    if (o.inner) undo = answer(o, 1, { inner: V.v / 60 });
    else undo = answer(o, V.v / o.min, {});
    done(undo, o.inner ? E.lasts(V.v) + ' of study added' : V.v ? o.label + ', ' + E.lasts(V.v) : o.label + ' skipped');
  },
  why: t => { V.why = V.why === t.r ? '' : t.r; buzz(8); draw(); },
  saveSkip: () => { const o = block(V.date, V.key), undo = answer(o, 0, { why: V.why || '' }); say(o.label + ' skipped', undo); show(V.from || 'now', V.back || {}); },
  clear: t => { const o = block(t.date, t.key); answer(o, null); $('sheet').close(); draw(); },
  tick: t => { const k = t.date + '|' + t.key, l = S.ticks[k] || []; save({ ticks: { ...S.ticks, [k]: l.includes(t.id) ? l.filter(x => x !== t.id) : [...l, t.id] } }); buzz(10); draw(); },
  all: t => { const n = now(), list = E.unanswered(S, t.date, n), log = S.log; for (const o of list) answer(o, 1); happy = Date.now() + 1200; say(list.length === 1 ? list[0].label + ' done' : 'All ' + list.length + ' done', () => save({ log: [...S.log, ...list.map(o => ({ id: stamp(), at: new Date().toISOString(), date: o.date, key: o.key, amt: null }))] })); draw(); },
  tip: t => show('tip', { i: +t.i }),
  accept: t => { const s = E.suggestions(S, now())[+t.i], was = S.changes; save({ changes: [...S.changes, { id: stamp(), block: s.block, start: E.add(now().date, 1), ...s.next }] }); show('week'); say('Changed from the next one on', () => save({ changes: was })); },
  leave: t => { const s = E.suggestions(S, now())[+t.i]; save({ snooze: { ...S.snooze, [s.block]: E.add(now().date, 21) } }); show('week'); say('Left as it is'); },
  grow: () => { const was = S.habit, h = E.habitView(S, now()); save({ habit: { level: h.level + 1, since: E.add(now().date, 1) } }); buzz([12, 40, 24]); draw(); say(h.next + ' ' + h.unit + 's, starting tomorrow', () => save({ habit: was })); },
  rough: t => { save({ rough: { ...S.rough, [E.weekStart(now().date)]: !!t.on } }); show('week'); say(t.on ? 'Just the bedrock this week' : 'Back to normal'); },
  paste: () => load($('paste').value), backup,
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) ACT[b.dataset.act](b.dataset); });
$('sheet').addEventListener('click', e => { if (e.target === $('sheet')) $('sheet').close(); });
document.addEventListener('input', e => {
  if (e.target.id !== 'range') return;
  const o = block(V.date, V.key), max = +e.target.max, p = (V.v = +e.target.value) / max * 100;
  $('amt').textContent = E.lasts(V.v); $('fill').style.width = p + '%'; document.querySelector('.slide .hk').style.left = `clamp(40px,${p}%,calc(100% - 36px))`; buzz(4);
});
document.addEventListener('change', async e => { if (e.target.id === 'file' && e.target.files[0]) load(await e.target.files[0].text()); });
const tidy = () => { if (!document.hidden && ['now', 'day', 'week', 'term'].includes(V.at) && !$('sheet').open && document.activeElement?.tagName !== 'TEXTAREA') draw(); };
let left = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); return; } if (Date.now() - left > 6e5 && !['finish', 'skip', 'data'].includes(V.at)) V = { at: 'now' }; tidy(); });
setInterval(tidy, 30000);
draw();
if ('serviceWorker' in navigator && !pretend) navigator.serviceWorker.register('sw.js').catch(() => {});
