import './style.css';
import { EXERCISES, MUSCLES } from './data/exercises.ts';
import { SPLITS, splitById, type Split } from './data/splits.ts';
import { TARGETS } from './data/targets.ts';
import { load, store } from './logic/storage.ts';
import { validateSave, describeSave, type LoggedSet, type Save, type Session } from './logic/save.ts';
import { today, upNext, type Today } from './logic/rotation.ts';
import { weeklySets, band, e1rm } from './logic/volume.ts';
import { adherence, weekStreak } from './logic/adherence.ts';
import { toISO, addDays, weekStart } from './logic/dates.ts';
import { squaddie, type Mood } from './ui/squaddie.ts';
import { guideHTML } from './ui/guide.ts';
import { beep, pop, fanfare } from './ui/sound.ts';

type Tab = 'today' | 'progress' | 'splits' | 'guide';

let save: Save = load();
let tab: Tab = 'today';
let volWeek = weekStart(toISO(new Date()));
let heatPick: string | null = null;
let sheet: string | null = null; // HTML of the open bottom sheet
let editing: { ex: string; index: number | null } | null = null; // set being logged
let pendingSplit: string | null = null;
let timerEnd = 0;
let timerId = 0;

const app = document.getElementById('app')!;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const todayISO = () => toISO(new Date());
const exName = (id: string) => EXERCISES[id]?.name ?? id;
const active = (): Split | undefined => (save.active ? splitById(save.active.splitId) : undefined);
const commit = () => { store(save); render(); };

// ---- units: stored in lb, shown in the chosen unit ----
const KG = 0.45359237;
const show = (lb: number) => (save.settings.unit === 'lb' ? Math.round(lb * 10) / 10 : Math.round(lb * KG * 2) / 2);
const toLb = (v: number) => (save.settings.unit === 'lb' ? v : v / KG);
const step = () => (save.settings.unit === 'lb' ? 5 : 2.5);
const fmtSet = (s: LoggedSet) => `${show(s.lb)}×${s.reps}`;

// ---- history helpers ----
function lastSetsFor(ex: string, excludeId?: string): LoggedSet[] {
  const done = save.sessions.filter((s) => s.done && s.id !== excludeId && s.sets.some((x) => x.ex === ex));
  done.sort((a, b) => (a.date < b.date ? 1 : -1));
  return done[0]?.sets.filter((x) => x.ex === ex) ?? [];
}

function draftFor(t: Today): Session | null {
  return t.kind === 'train' ? t.draft : null;
}

function ensureDraft(dayIdx: number): Session {
  const d = todayISO();
  let s = save.sessions.find((x) => !x.done && x.date === d && x.splitId === save.active!.splitId);
  if (!s) {
    s = { id: crypto.randomUUID(), date: d, splitId: save.active!.splitId, dayIdx, sets: [], done: false };
    save.sessions.push(s);
  }
  return s;
}

// ---- render ----
function render(): void {
  const body = tab === 'today' ? todayView() : tab === 'progress' ? progressView() : tab === 'splits' ? splitsView() : guideHTML();
  const tabs: [Tab, string, string][] = [
    ['today', 'Today', 'M4 12h3l2-5 4 10 2-5h5'],
    ['progress', 'Progress', 'M4 20V10M10 20V4M16 20v-7M22 20H2'],
    ['splits', 'Splits', 'M4 6h16M4 12h16M4 18h10'],
    ['guide', 'Guide', 'M5 4h10l4 4v12H5zM9 12h6M9 16h6'],
  ];
  app.innerHTML = `
    <header class="top"><h1>Split<span>Squad</span></h1>
      <button class="icon-btn" data-act="settings" aria-label="Settings"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg></button>
    </header>
    <main>${body}</main>
    <div id="timer" class="timer" hidden></div>
    <nav class="tabs">${tabs.map(([t, label, d]) => `<button data-tab="${t}" class="${t === tab ? 'on' : ''}" aria-current="${t === tab}"><svg viewBox="0 0 24 24"><path d="${d}"/></svg>${label}</button>`).join('')}</nav>
    ${sheet ? `<div class="scrim" data-act="close"></div><section class="sheet" role="dialog" aria-modal="true">${sheet}</section>` : ''}`;
  tickTimer();
}

function hero(mood: Mood, title: string, sub: string): string {
  return `<div class="hero">${squaddie(mood, 88)}<div><h2>${title}</h2><p>${sub}</p></div></div>`;
}

function todayView(): string {
  const split = active();
  const t = today(save, split, todayISO());
  if (t.kind === 'none' || !split) {
    return hero('wave', 'Hi! I\'m Squaddie.', 'Pick a split and I\'ll keep you on track.') +
      `<button class="big" data-tab="splits">Choose a split</button>
       <button class="ghost" data-tab="guide">Which split is best?</button>`;
  }
  if (t.kind === 'rest') {
    return hero('sleepy', 'Rest day', `Muscles grow while you rest. Next up: <b>${esc(split.days[t.nextIdx].name)}</b>.`) +
      `<button class="ghost" data-act="pickday">Train anyway</button>`;
  }
  if (t.kind === 'done') {
    const n = t.session.sets.length;
    return hero('pumped', 'Session done!', `${esc(split.days[t.session.dayIdx].name)}: ${n} sets logged. Next: <b>${esc(split.days[t.nextIdx].name)}</b>.`) +
      chips(split, t.nextIdx - 1) + `<button class="ghost" data-act="pickday">Do another session</button>`;
  }
  const day = split.days[t.dayIdx];
  const draft = draftFor(t);
  const logged = draft?.sets ?? [];
  const planned = new Set(day.items.map((i) => i.ex));
  const extras = [...new Set(logged.map((s) => s.ex))].filter((e) => !planned.has(e)).map((ex) => ({ ex, sets: 0, reps: '' }));
  const cards = [...day.items, ...extras].map((item) => {
    const mine = logged.map((s, i) => ({ s, i })).filter((x) => x.s.ex === item.ex);
    const last = lastSetsFor(item.ex, draft?.id);
    const dots: string[] = mine.map(({ s, i }) => `<button class="set done" data-act="edit" data-ex="${item.ex}" data-i="${i}" aria-label="Edit set ${fmtSet(s)}">${fmtSet(s)}</button>`);
    for (let k = mine.length; k < item.sets; k++) {
      dots.push(k === mine.length
        ? `<button class="set next" data-act="log" data-ex="${item.ex}" aria-label="Log set ${k + 1}">+</button>`
        : `<span class="set todo" aria-hidden="true"></span>`);
    }
    if (mine.length >= item.sets) dots.push(`<button class="set extra" data-act="log" data-ex="${item.ex}" aria-label="Add a set">+</button>`);
    const complete = mine.length >= item.sets && item.sets > 0;
    return `<div class="card ex ${complete ? 'complete' : ''}">
      <div class="ex-head"><h3>${esc(exName(item.ex))}</h3><span class="tag">${item.sets ? `${item.sets} × ${item.reps}` : 'extra'}</span></div>
      <p class="last">${last.length ? `Last time: ${last.map(fmtSet).join(', ')} ${save.settings.unit}` : 'First time, find a weight that feels hard by the last reps.'}</p>
      <div class="sets">${dots.join('')}</div></div>`;
  }).join('');
  const total = day.items.reduce((n, i) => n + i.sets, 0);
  const pct = Math.min(100, Math.round((logged.length / total) * 100));
  return `<div class="today-head">
      ${squaddie(logged.length ? 'happy' : 'wave', 64)}
      <div><p class="eyebrow">${esc(split.name)}</p><h2>${esc(day.name)}</h2>
      <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div></div>
    </div>
    ${chips(split, t.dayIdx)}
    ${cards}
    <button class="ghost small-btn" data-act="addex">+ Add an exercise</button>
    <button class="big" data-act="finish" ${logged.length ? '' : 'disabled'}>Finish session</button>
    <button class="ghost small-btn" data-act="pickday">Swap to another day</button>`;
}

function chips(split: Split, from: number): string {
  return `<div class="upnext"><span>Up next</span>${upNext(split, from, 3).map((i) => `<b>${esc(split.days[i].name)}</b>`).join('<i>›</i>')}</div>`;
}

function progressView(): string {
  const split = active();
  const d = todayISO();
  if (!split) return hero('meh', 'No split yet', 'Pick one and your progress shows up here.') + '<button class="big" data-tab="splits">Choose a split</button>';
  const a = adherence(save, split.perWeek, d);
  const streak = weekStreak(save, split.perWeek, d);
  const mood: Mood = a.pct >= 0.9 ? 'pumped' : a.pct >= 0.6 ? 'happy' : 'meh';
  const R = 34, C = 2 * Math.PI * R;
  const ring = `<svg class="ring" viewBox="0 0 80 80" role="img" aria-label="Adherence ${Math.round(a.pct * 100)} percent"><circle cx="40" cy="40" r="${R}" class="ring-bg"/><circle cx="40" cy="40" r="${R}" class="ring-fg" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - a.pct)}"/><text x="40" y="45">${Math.round(a.pct * 100)}%</text></svg>`;

  // volume
  const v = weeklySets(save.sessions, volWeek, save.settings.indirect);
  const max = 25;
  const bars = MUSCLES.map((m) => {
    const n = Math.round(v[m] * 10) / 10;
    const b = band(n);
    return `<div class="vbar" aria-label="${m}: ${n} sets, ${b === 'in' ? 'in range' : b}"><span class="m">${m}</span>
      <div class="track"><i class="zone" style="left:${(TARGETS.low / max) * 100}%;width:${((TARGETS.high - TARGETS.low) / max) * 100}%"></i><i class="fill ${b}" style="width:${Math.min(100, (n / max) * 100)}%"></i></div>
      <span class="n">${n}</span></div>`;
  }).join('');
  const thisWeek = weekStart(d);

  // heatmap: 16 weeks, columns = weeks
  const doneDates = new Map<string, number>();
  for (const s of save.sessions) if (s.done) doneDates.set(s.date, (doneDates.get(s.date) ?? 0) + s.sets.length);
  const startHeat = addDays(thisWeek, -7 * 15);
  let cells = '';
  for (let w = 0; w < 16; w++) {
    for (let dd = 0; dd < 7; dd++) {
      const date = addDays(startHeat, w * 7 + dd);
      const future = date > d;
      const sets = doneDates.get(date) ?? 0;
      const lvl = future ? 'future' : sets === 0 ? 'l0' : sets < 12 ? 'l1' : sets < 20 ? 'l2' : 'l3';
      cells += `<button class="hc ${lvl} ${date === heatPick ? 'pick' : ''}" style="grid-column:${w + 1};grid-row:${dd + 1}" data-act="heat" data-date="${date}" ${future ? 'disabled' : ''} aria-label="${date}: ${sets} sets"></button>`;
    }
  }
  const picked = heatPick ? save.sessions.filter((s) => s.done && s.date === heatPick) : [];
  const pickHTML = heatPick ? `<div class="card pickday"><b>${heatPick}</b>${picked.length ? picked.map((s) => {
    const sp = splitById(s.splitId);
    return `<p>${esc(sp?.days[s.dayIdx]?.name ?? 'Session')}: ${s.sets.map((x) => `${esc(exName(x.ex))} ${fmtSet(x)}`).join(', ')}</p>`;
  }).join('') : '<p>Nothing logged.</p>'}</div>` : '';

  // lifts
  const byEx = new Map<string, { date: string; best: number; set: LoggedSet }[]>();
  for (const s of [...save.sessions].filter((x) => x.done).sort((x, y) => (x.date < y.date ? -1 : 1))) {
    for (const set of s.sets) {
      const arr = byEx.get(set.ex) ?? [];
      const e = e1rm(set.lb, set.reps);
      const cur = arr.find((x) => x.date === s.date);
      if (cur) { if (e > cur.best) { cur.best = e; cur.set = set; } } else arr.push({ date: s.date, best: e, set });
      byEx.set(set.ex, arr);
    }
  }
  const lifts = [...byEx.entries()].map(([ex, pts]) => {
    const lo = Math.min(...pts.map((p) => p.best)), hi = Math.max(...pts.map((p) => p.best));
    const path = pts.map((p, i) => `${pts.length === 1 ? 50 : (i / (pts.length - 1)) * 100},${hi === lo ? 15 : 28 - ((p.best - lo) / (hi - lo)) * 26}`).join(' ');
    const latest = pts[pts.length - 1];
    const trend = pts.length > 1 ? (latest.best > pts[0].best ? 'up' : latest.best < pts[0].best ? 'down' : '') : '';
    return `<div class="lift"><span>${esc(exName(ex))}</span><svg viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><polyline points="${path}"/></svg><b class="${trend}">${fmtSet(latest.set)}</b></div>`;
  }).join('');

  return `<div class="stats">
      <div class="card stat">${ring}<p>${a.done} of ${a.planned} sessions<br><small>last 4 weeks</small></p></div>
      <div class="card stat">${squaddie(mood, 64)}<p><b class="streak">${streak}</b> week streak<br><small>${split.perWeek}+ sessions a week</small></p></div>
    </div>
    <div class="card">
      <div class="row"><h3>Weekly sets</h3>
        <div class="wk"><button data-act="wk" data-d="-7" aria-label="Previous week">‹</button><span>${volWeek === thisWeek ? 'This week' : volWeek}</span><button data-act="wk" data-d="7" ${volWeek >= thisWeek ? 'disabled' : ''} aria-label="Next week">›</button></div></div>
      <p class="small">Shaded zone = ${TARGETS.low}-${TARGETS.high} hard sets. <span class="key under">under</span><span class="key in">in range</span><span class="key high">high</span></p>
      ${bars}
    </div>
    <div class="card"><h3>Last 16 weeks</h3><div class="heat">${cells}</div>${pickHTML}</div>
    <div class="card"><h3>Lifts</h3>${lifts || '<p class="small">Log a session to see your lifts climb.</p>'}</div>`;
}

function splitsView(): string {
  return `<p class="lead">Pick by how many days you can really train. Not sure? Read the <a href="#" data-tab="guide">Guide</a>.</p>` +
    SPLITS.map((s) => {
      const on = save.active?.splitId === s.id;
      return `<div class="card split ${on ? 'active' : ''}">
        <div class="ex-head"><h3>${esc(s.name)}</h3>${on ? '<span class="tag on">Active</span>' : ''}</div>
        <div class="pills"><span>${s.perWeek} days/wk</span><span>each muscle ${s.freq}</span><span>${esc(s.level)}</span></div>
        <p>${esc(s.blurb)}</p>
        <p class="small">${s.days.map((d) => esc(d.name)).join(' · ')}</p>
        ${on ? '' : `<button class="ghost" data-act="use" data-id="${s.id}">Use this split</button>`}
      </div>`;
    }).join('');
}

// ---- sheets ----
function logSheet(ex: string, index: number | null): string {
  const t = today(save, active(), todayISO());
  const draft = draftFor(t);
  const mine = draft?.sets.filter((s) => s.ex === ex) ?? [];
  let base: LoggedSet | undefined;
  if (index !== null) base = draft!.sets[index];
  else {
    const last = lastSetsFor(ex, draft?.id);
    base = last[mine.length] ?? mine[mine.length - 1] ?? last[last.length - 1];
  }
  const w = base ? show(base.lb) : save.settings.unit === 'lb' ? 45 : 20;
  const r = base?.reps ?? 8;
  const rir = base?.rir ?? null;
  const rirs: [string, number | null][] = [['—', null], ['0', 0], ['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5+', 5]];
  return `<h2>${esc(exName(ex))}</h2>
    <label class="field">Weight (${save.settings.unit})
      <div class="stepper"><button data-act="nudge" data-f="w" data-d="-1" aria-label="Less weight">−</button><input id="f-w" inputmode="decimal" value="${w}"><button data-act="nudge" data-f="w" data-d="1" aria-label="More weight">+</button></div></label>
    <label class="field">Reps
      <div class="stepper"><button data-act="nudge" data-f="r" data-d="-1" aria-label="Fewer reps">−</button><input id="f-r" inputmode="numeric" value="${r}"><button data-act="nudge" data-f="r" data-d="1" aria-label="More reps">+</button></div></label>
    <div class="field">Reps left in the tank (optional)
      <div class="rir">${rirs.map(([l, v]) => `<button data-act="rir" data-v="${v ?? ''}" class="${v === rir ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <button class="big" data-act="saveset">${index === null ? 'Log set ✓' : 'Save ✓'}</button>
    ${index !== null ? '<button class="ghost danger" data-act="delset">Delete set</button>' : ''}`;
}

function settingsSheet(): string {
  const s = save.settings;
  const opt = (name: string, val: string, cur: string, label: string) =>
    `<button data-act="set" data-k="${name}" data-v="${val}" class="${cur === val ? 'on' : ''}">${label}</button>`;
  return `<h2>Settings</h2>
    <div class="field">Missed a day?<div class="seg">${opt('mode', 'rotation', s.mode, 'Rotation continues')}${opt('mode', 'calendar', s.mode, 'Follow the calendar')}</div>
      <p class="small">${s.mode === 'rotation' ? 'You always get the next session, whatever the day.' : 'Each weekday has a fixed session; missed ones are skipped.'}</p></div>
    <div class="field">Units<div class="seg">${opt('unit', 'lb', s.unit, 'lb')}${opt('unit', 'kg', s.unit, 'kg')}</div></div>
    <div class="field">Rest timer<div class="seg">${['0', '60', '90', '120', '180'].map((v) => opt('restSec', v, String(s.restSec), v === '0' ? 'Off' : `${Number(v) / 60}m`)).join('')}</div></div>
    <div class="field">Indirect sets count as<div class="seg">${['0', '0.5', '1'].map((v) => opt('indirect', v, String(s.indirect), v)).join('')}</div></div>
    <div class="field">Sounds<div class="seg">${opt('sound', 'true', String(s.sound), 'On')}${opt('sound', 'false', String(s.sound), 'Off')}</div></div>
    <div class="field">Backup<p class="small">This device: ${describeSave(save)}</p>
      <div class="seg"><button data-act="export">Export save</button><button data-act="import">Import save</button></div>
      <input type="file" id="f-import" accept="application/json,.json" hidden></div>
    <button class="ghost danger" data-act="reset">Reset everything</button>
    <p class="small center">Build ${__BUILD__}</p>`;
}

function pickDaySheet(): string {
  const split = active()!;
  return `<h2>Which session?</h2>${split.days.map((d, i) => `<button class="ghost" data-act="startday" data-i="${i}">${esc(d.name)}</button>`).join('')}`;
}

function addExSheet(): string {
  return `<h2>Add an exercise</h2><div class="exlist">${Object.entries(EXERCISES).map(([id, e]) =>
    `<button class="ghost" data-act="log" data-ex="${id}">${esc(e.name)} <small>${e.primary}</small></button>`).join('')}</div>`;
}

function useSheet(id: string): string {
  const s = splitById(id)!;
  return `<h2>Start ${esc(s.name)}?</h2>
    <label class="field">Start date<input type="date" id="f-start" value="${todayISO()}"></label>
    <p class="small">Your old sessions stay in your history. The new split starts at day 1.</p>
    <button class="big" data-act="confirmuse">Let's go!</button>`;
}

// ---- rest timer ----
function startTimer(): void {
  if (!save.settings.restSec) return;
  timerEnd = Date.now() + save.settings.restSec * 1000;
  clearInterval(timerId);
  timerId = window.setInterval(tickTimer, 250);
  tickTimer();
}

function tickTimer(): void {
  const el = document.getElementById('timer');
  if (!el) return;
  if (!timerEnd) { el.hidden = true; return; }
  const left = Math.ceil((timerEnd - Date.now()) / 1000);
  if (left <= 0) {
    timerEnd = 0;
    clearInterval(timerId);
    if (save.settings.sound) beep();
    navigator.vibrate?.([200, 100, 200]);
    el.hidden = false;
    el.innerHTML = '<b>Rest over, next set!</b>';
    setTimeout(() => { if (!timerEnd) el.hidden = true; }, 3000);
    return;
  }
  el.hidden = false;
  el.innerHTML = `<span>Rest</span><b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b>
    <button data-act="t30">+30s</button><button data-act="tskip">Skip</button>`;
}

// ---- confetti ----
function confetti(): void {
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from({ length: 40 }, (_, i) =>
    `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.4}s;--h:${(i * 47) % 360}"></i>`).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2200);
}

// ---- events ----
function readNum(id: string): number {
  return Number((document.getElementById(id) as HTMLInputElement).value.replace(',', '.'));
}

let rirPick: number | null = null;

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tab],[data-act]');
  if (!el) return;
  if (el.dataset.tab) {
    e.preventDefault();
    tab = el.dataset.tab as Tab;
    sheet = null;
    render();
    window.scrollTo(0, 0);
    return;
  }
  const act = el.dataset.act!;
  const split = active();
  switch (act) {
    case 'close': sheet = null; editing = null; render(); break;
    case 'settings': sheet = settingsSheet(); render(); break;
    case 'log': {
      editing = { ex: el.dataset.ex!, index: null };
      sheet = logSheet(editing.ex, null);
      rirPick = null;
      render();
      const on = document.querySelector<HTMLElement>('.rir .on');
      rirPick = on?.dataset.v ? Number(on.dataset.v) : null;
      break;
    }
    case 'edit': {
      editing = { ex: el.dataset.ex!, index: Number(el.dataset.i) };
      sheet = logSheet(editing.ex, editing.index);
      render();
      const on = document.querySelector<HTMLElement>('.rir .on');
      rirPick = on?.dataset.v ? Number(on.dataset.v) : null;
      break;
    }
    case 'nudge': {
      const f = el.dataset.f!;
      const input = document.getElementById(`f-${f}`) as HTMLInputElement;
      const cur = Number(input.value.replace(',', '.')) || 0;
      const next = cur + Number(el.dataset.d) * (f === 'w' ? step() : 1);
      input.value = String(Math.max(0, Math.round(next * 10) / 10));
      break;
    }
    case 'rir':
      document.querySelectorAll('.rir button').forEach((b) => b.classList.remove('on'));
      el.classList.add('on');
      rirPick = el.dataset.v === '' ? null : Number(el.dataset.v);
      break;
    case 'saveset': {
      if (!editing || !split) break;
      const w = readNum('f-w'), r = readNum('f-r');
      if (!(w >= 0) || !(r >= 1) || !Number.isFinite(w) || !Number.isFinite(r)) { alert('Check the weight and reps.'); break; }
      const t = today(save, split, todayISO());
      const dayIdx = t.kind === 'train' ? t.dayIdx : 0;
      const draft = ensureDraft(dayIdx);
      const set: LoggedSet = { ex: editing.ex, lb: Math.round(toLb(w) * 100) / 100, reps: Math.round(r), rir: rirPick };
      if (editing.index === null) {
        draft.sets.push(set);
        if (save.settings.sound) pop();
        startTimer();
      } else draft.sets[editing.index] = set;
      sheet = null; editing = null;
      commit();
      break;
    }
    case 'delset': {
      const t = today(save, split, todayISO());
      const draft = draftFor(t);
      if (draft && editing?.index !== null && editing) draft.sets.splice(editing.index, 1);
      sheet = null; editing = null;
      commit();
      break;
    }
    case 'finish': {
      const draft = draftFor(today(save, split, todayISO()));
      if (!draft || !draft.sets.length) break;
      draft.done = true;
      timerEnd = 0;
      commit();
      confetti();
      if (save.settings.sound) fanfare();
      break;
    }
    case 'pickday': sheet = pickDaySheet(); render(); break;
    case 'startday': {
      const i = Number(el.dataset.i);
      const d = todayISO();
      const existing = save.sessions.find((x) => !x.done && x.date === d && x.splitId === save.active!.splitId);
      if (existing) existing.dayIdx = i;
      else save.sessions.push({ id: crypto.randomUUID(), date: d, splitId: save.active!.splitId, dayIdx: i, sets: [], done: false });
      sheet = null;
      commit();
      break;
    }
    case 'addex': sheet = addExSheet(); render(); break;
    case 'use': pendingSplit = el.dataset.id!; sheet = useSheet(pendingSplit); render(); break;
    case 'confirmuse': {
      const start = (document.getElementById('f-start') as HTMLInputElement).value || todayISO();
      // drop an unfinished draft from the old split
      save.sessions = save.sessions.filter((s) => s.done || s.splitId === pendingSplit);
      save.active = { splitId: pendingSplit!, start };
      sheet = null; tab = 'today';
      commit();
      break;
    }
    case 'wk': volWeek = addDays(volWeek, Number(el.dataset.d)); render(); break;
    case 'heat': heatPick = heatPick === el.dataset.date ? null : el.dataset.date!; render(); break;
    case 't30': timerEnd += 30_000; tickTimer(); break;
    case 'tskip': timerEnd = 0; clearInterval(timerId); tickTimer(); break;
    case 'set': {
      const k = el.dataset.k!, v = el.dataset.v!;
      const s = save.settings;
      if (k === 'mode') s.mode = v as typeof s.mode;
      if (k === 'unit') s.unit = v as typeof s.unit;
      if (k === 'restSec') s.restSec = Number(v);
      if (k === 'indirect') s.indirect = Number(v);
      if (k === 'sound') s.sound = v === 'true';
      store(save);
      sheet = settingsSheet();
      render();
      break;
    }
    case 'export': {
      const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `split-squad-${todayISO()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      break;
    }
    case 'import': document.getElementById('f-import')?.click(); break;
    case 'reset':
      if (confirm('Delete all sessions and settings on this device? Export first if you want a backup.') &&
          confirm('Really? This cannot be undone.')) {
        localStorage.removeItem('split-squad-save');
        save = load();
        sheet = null; tab = 'today';
        render();
      }
      break;
  }
});

document.addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  if (input.id !== 'f-import' || !input.files?.[0]) return;
  try {
    const next = validateSave(JSON.parse(await input.files[0].text()));
    if (confirm(`Replace this device's save?\n\nThis device: ${describeSave(save)}\nFile: ${describeSave(next)}`)) {
      save = next;
      store(save);
      sheet = null;
      render();
    }
  } catch (err) {
    alert(`Couldn't import: ${(err as Error).message}`);
  }
  input.value = '';
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheet) { sheet = null; editing = null; render(); }
});

// Re-render when the app comes back (the date may have changed overnight).
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sheet) render(); });

render();

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
