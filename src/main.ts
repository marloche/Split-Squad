import './style.css';
import { EXERCISES, MUSCLES, type Muscle } from './data/exercises.ts';
import { SPLITS, splitById, type Split } from './data/splits.ts';
import { TARGETS } from './data/targets.ts';
import { load, store } from './logic/storage.ts';
import { closeDrafts, validateSave, describeSave, type LoggedSet, type Save, type Session } from './logic/save.ts';
import { today, type Today } from './logic/rotation.ts';
import { weeklySets, shortMuscles, e1rm } from './logic/volume.ts';
import { adherence, weekStreak } from './logic/adherence.ts';
import { toISO, fromISO, addDays, weekStart } from './logic/dates.ts';
import { AWNING, DEFS, GEAR, LEFT, RIGHT, STAGE, TAB_ICONS, TENT, bell, face, signSVG, strongman, ticket, towers } from './ui/art.ts';
import { guideHTML } from './ui/guide.ts';
import { beep, pop, fanfare } from './ui/sound.ts';

type Tab = 'today' | 'progress' | 'splits' | 'guide';
type Booth =
  | { kind: 'edit'; ex: string; index: number; w: string; r: string; rir: number | null; err: string }
  | { kind: 'day' } | { kind: 'pick' } | { kind: 'add' } | { kind: 'split'; id: string } | { kind: 'settings' }
  | { kind: 'reset' } | { kind: 'import'; next: Save } | { kind: 'badfile'; why: string };

let save: Save = load();
let tab: Tab = 'today';
let volWeek = weekStart(toISO(new Date()));
let lightDay: string | null = null; // day picked on the bulb board
let booth: Booth | null = null;
let picked: string | null = null; // lift tapped by hand; null = first unfinished one
let entry: { key: string; w: string; r: string } | null = null; // numbers on the globes
let addGroup = 0;
let timerEnd = 0;
let timerId = 0;
let notice = ''; // short message shown on the sign
let noticeId = 0;
let lastPuck: number | null = null;

const app = document.getElementById('app')!;
document.body.insertAdjacentHTML('afterbegin', DEFS + TENT);
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const todayISO = () => toISO(new Date());
const exName = (id: string) => EXERCISES[id]?.name ?? id;
const active = (): Split | undefined => (save.active ? splitById(save.active.splitId) : undefined);
const commit = () => { store(save); render(); };
const fmtDate = (iso: string, long = false) => fromISO(iso).toLocaleDateString('en-US', long ? { weekday: 'long', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

// ---- units: stored in lb, shown in the chosen unit ----
const KG = 0.45359237;
const show = (lb: number) => (save.settings.unit === 'lb' ? Math.round(lb * 10) / 10 : Math.round(lb * KG * 2) / 2);
const toLb = (v: number) => Math.round((save.settings.unit === 'lb' ? v : v / KG) * 100) / 100;
const step = () => (save.settings.unit === 'lb' ? 5 : 2.5);
/** "135 × 8, 8, 7", or every set in full when the weight changed. */
function fmtSets(sets: LoggedSet[]): string {
  if (sets.every((s) => s.lb === sets[0].lb)) return `${show(sets[0].lb)} × ${sets.map((s) => s.reps).join(', ')}`;
  return sets.map((s) => `${show(s.lb)} × ${s.reps}`).join(', ');
}
const parse = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));
/** Returns the clean numbers, or a sentence saying what to fix. */
function readSet(w: string, r: string): { lb: number; reps: number } | string {
  const wn = parse(w), rn = parse(r);
  if (!Number.isFinite(wn) || wn < 0) return 'Weight: use 0 or more.';
  if (!Number.isFinite(rn) || rn < 1) return 'Reps: use 1 or more.';
  return { lb: toLb(wn), reps: Math.round(rn) };
}

// ---- today's workout ----
function lastSetsFor(ex: string, excludeId?: string): LoggedSet[] {
  const done = save.sessions.filter((s) => s.done && s.id !== excludeId && s.sets.some((x) => x.ex === ex));
  done.sort((a, b) => (a.date < b.date ? 1 : -1));
  return done[0]?.sets.filter((x) => x.ex === ex) ?? [];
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

interface Lift { ex: string; sets: number; reps: string; mine: { s: LoggedSet; i: number }[] }
function workout(split: Split, t: Today & { kind: 'train' }) {
  const day = split.days[t.dayIdx];
  const logged = t.draft?.sets ?? [];
  const planned = new Set(day.items.map((i) => i.ex));
  const extra = [...new Set([...logged.map((s) => s.ex), ...(picked ? [picked] : [])])].filter((e) => !planned.has(e));
  const lifts: Lift[] = [...day.items, ...extra.map((ex) => ({ ex, sets: 0, reps: '' }))]
    .map((it) => ({ ...it, mine: logged.map((s, i) => ({ s, i })).filter((x) => x.s.ex === it.ex) }));
  const act = lifts.find((l) => l.ex === picked) ?? lifts.find((l) => l.mine.length < l.sets) ?? null;
  return { day, lifts, act, logged, total: day.items.reduce((n, i) => n + i.sets, 0) };
}

/** Starting numbers for the next set: last time's set, unless today's weight already changed. */
function entryFor(l: Lift, draftId?: string): { key: string; w: string; r: string } {
  const key = `${l.ex}:${l.mine.length}`;
  if (entry?.key === key) return entry;
  const last = lastSetsFor(l.ex, draftId), n = l.mine.length;
  const prev = l.mine[n - 1]?.s;
  const same = last[n] ?? last[last.length - 1];
  const lb = prev && prev.lb !== last[n - 1]?.lb ? prev.lb : (same ?? prev)?.lb;
  const reps = (last[n] ?? prev ?? same)?.reps ?? 8;
  entry = { key, w: String(lb === undefined ? (save.settings.unit === 'lb' ? 45 : 20) : show(lb)), r: String(reps) };
  return entry;
}

// ---- shared pieces ----
function marquee(title: string, sub: string, right = ''): string {
  return `<div class="mq"><h1>${title}</h1><p>${sub}</p><div class="mq-r">${right}</div></div>`;
}
const gear = `<button data-act="settings" aria-label="Settings">${GEAR}</button>`;
const sign = (cls: string, inner: string, attrs = '', tag = 'div') => `<${tag} class="board ${cls}" ${attrs}><span class="in">${inner}</span></${tag}>`;
const page = (head: string, body: string, cls = '') => `<header class="head">${head}</header><main class="page ${cls}">${body}</main>`;
const seg = (opts: { label: string; attrs: string; on?: boolean }[], cls = '') =>
  `<div class="seg ${cls}">${opts.map((o) => `<button ${o.attrs} class="${o.on ? 'on' : ''}" aria-pressed="${!!o.on}">${o.label}</button>`).join('')}</div>`;

const clock = () => {
  const left = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
};

// ---- render ----
function render(): void {
  const oldMain = app.querySelector('main'), oldTab = app.dataset.tab, scroll = oldMain?.scrollTop ?? 0;
  const boothScroll = app.querySelector('.booth')?.scrollTop ?? 0, hadBooth = !!app.querySelector('.booth');
  const body = tab === 'today' ? todayView() : tab === 'progress' ? progressView() : tab === 'splits' ? splitsView()
    : page(marquee("What's the best split?", 'What the research says'), guideHTML(), 'reading');
  const names: [Tab, string][] = [['today', 'Today'], ['progress', 'Progress'], ['splits', 'Splits'], ['guide', 'Guide']];
  app.dataset.tab = tab;
  app.innerHTML = `<div class="screen" ${booth ? 'inert' : ''}>${body}
    <nav class="tabs">${names.map(([t, label]) => `<button data-tab="${t}" class="${t === tab ? 'on' : ''}" ${t === tab ? 'aria-current="page"' : ''}>${TAB_ICONS[t]}<span>${label}</span></button>`).join('')}</nav></div>
    ${booth ? `<div class="scrim" data-act="close"></div><section class="booth" role="dialog" aria-modal="true" tabindex="-1">${AWNING}<div class="booth-in">${boothView(booth)}</div></section>` : ''}`;
  const main = app.querySelector('main');
  if (main && oldTab === tab) main.scrollTop = scroll;
  const el = app.querySelector<HTMLElement>('.booth');
  if (el) { if (hadBooth) el.scrollTop = boothScroll; else { el.classList.add('opening'); el.focus({ preventScroll: true }); } }
  layout();
  tick();
}

/** Draws the signs at their real size and puts the puck beside the lift in progress. */
function layout(): void {
  app.querySelectorAll<HTMLElement>('.board').forEach((b) => {
    b.querySelector('.sign')?.remove();
    b.insertAdjacentHTML('afterbegin', signSVG(b.clientWidth, b.clientHeight, b.classList.contains('act')));
  });
  const puck = app.querySelector<HTMLElement>('.puck');
  if (!puck) { lastPuck = null; return; }
  const act = app.querySelector<HTMLElement>('.boards .act');
  const y = act ? act.offsetTop + act.offsetHeight - 14 - Math.min(1, Number(puck.dataset.f)) * (act.offsetHeight - 28) : 14;
  puck.style.transition = 'none';
  puck.style.transform = `translateY(${lastPuck ?? y}px)`;
  void puck.offsetHeight;
  puck.style.transition = '';
  puck.style.transform = `translateY(${y}px)`;
  if (lastPuck !== y) act?.scrollIntoView({ block: 'nearest' });
  lastPuck = y;
}

function scene(head: string, art: string, text: string, buttons: string): string {
  return `<header class="head">${head}</header><main class="scene">${art}<div class="say">${text}</div><div class="acts">${STAGE}${buttons}</div></main>`;
}

function todayView(): string {
  const split = active();
  const t = today(save, split, todayISO());
  if (t.kind === 'none' || !split) {
    return scene(marquee('Split-Squad', 'Step right up!', gear), strongman('joy', true),
      "<h2>Hi, I'm Squaddie!</h2><p>Pick a split and I'll keep you on it.</p>",
      '<button class="gold" data-tab="splits">Choose a split</button><button class="line" data-tab="guide">Which split is best?</button>');
  }
  if (t.kind === 'rest') {
    return scene(marquee('Rest day', 'The tent is closed', gear), strongman('sleep', false, 'zzz'),
      `<p>Muscles grow while you rest.<br>Next up: <b>${esc(split.days[t.nextIdx].name)}</b></p>`,
      '<button class="line" data-act="pickday">Train anyway</button>');
  }
  if (t.kind === 'done') {
    const day = split.days[t.session.dayIdx], total = day.items.reduce((n, i) => n + i.sets, 0), n = t.session.sets.length;
    const ws = weekStart(todayISO());
    const week = new Set(save.sessions.filter((s) => s.done && s.date >= ws).map((s) => s.date)).size;
    const count = week <= split.perWeek ? `${week} of ${split.perWeek} workouts` : plural(week, 'workout');
    return scene(marquee(`${esc(day.name)} done!`, n <= total ? `${n} of ${total} sets` : plural(n, 'set'), gear), strongman('joy', true, 'bell'),
      `<p>That's ${count} this week.<br>Next up: <b>${esc(split.days[t.nextIdx].name)}</b></p>`,
      '<button class="line" data-act="pickday">Do another workout</button>');
  }

  const { lifts, act, logged } = workout(split, t);
  const boards = lifts.map((l) => {
    const n = l.mine.length;
    if (l !== act) {
      const dots = Array.from({ length: Math.max(l.sets, n) }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('');
      return sign('', `<b>${esc(exName(l.ex))}</b><span class="dots">${dots}</span>`, `data-act="lift" data-ex="${l.ex}" aria-label="${esc(exName(l.ex))}, ${n} of ${l.sets || n} sets done"`, 'button');
    }
    const last = lastSetsFor(l.ex, t.draft?.id);
    const bulbs = l.mine.map(({ s, i }, k) => `<button class="on" data-act="edit" data-i="${i}" aria-label="Fix set ${k + 1}: ${show(s.lb)} ${save.settings.unit}, ${plural(s.reps, 'rep')}">${s.reps}</button>`).join('') +
      '<i></i>'.repeat(Math.max(l.sets - n, l.sets ? 0 : 1));
    return sign('act', `<h2>${esc(exName(l.ex))}</h2><span class="note">${l.reps ? `Aim for ${l.reps} reps` : 'Extra lift for today'}<br>${last.length ? `Last time: ${fmtSets(last)}` : 'First time, so find a hard weight'}</span><span class="bulbs">${bulbs}</span>`);
  }).reverse().join('');

  let lifter: string;
  if (act) {
    const e = entryFor(act, t.draft?.id);
    const globe = (f: 'w' | 'r', v: string, unit: string, name: string) => `<label class="globe"><input data-f="${f}" inputmode="${f === 'w' ? 'decimal' : 'numeric'}" value="${esc(v)}" class="${v.length > 4 ? 'long' : ''}" aria-label="${name}" autocomplete="off" enterkeyhint="done"><small>${unit}</small></label>`;
    const pm = (f: 'w' | 'r', d: number, label: string) => `<button class="pm" data-act="nudge" data-f="${f}" data-d="${d}" aria-label="${label}">${d < 0 ? '−' : '+'}</button>`;
    lifter = `<div class="bar">${globe('w', e.w, save.settings.unit, 'Weight')}${face('ok')}${globe('r', e.r, 'reps', 'Reps')}</div>
      <div class="ctl">${pm('w', -1, 'Less weight')}${pm('w', 1, 'More weight')}<button class="gold" data-act="log">Lift! Set ${act.mine.length + 1}</button>${pm('r', -1, 'Fewer reps')}${pm('r', 1, 'More reps')}</div>`;
  } else {
    const names = new Set(logged.map((s) => s.ex)).size;
    lifter = `<div class="bar"><div class="globe"><b>${logged.length}</b><small>sets</small></div>${face('joy')}<div class="globe"><b>${names}</b><small>lifts</small></div></div>
      <div class="ctl"><button class="gold" data-act="finish">Ring the bell!</button></div>`;
  }
  const f = act ? (act.sets ? act.mine.length / act.sets : 0.5) : 1;
  return `<header class="head climbing">${bell}<div id="sign">${todaySign()}</div></header>
    <main class="climb"><div class="ladder"><div class="tower"><div class="slot"></div><div class="puck" data-f="${f}"></div></div><div class="boards">${boards}</div></div></main>
    <div class="lifter">${STAGE}${lifter}</div>`;
}

/** The sign over today's workout: the day, a running rest timer, or a short message. */
function todaySign(): string {
  const split = active(), t = today(save, split, todayISO());
  if (!split || t.kind !== 'train') return '';
  const { day, act, logged, total } = workout(split, t);
  const tools = `<button data-act="day">Day</button>${gear}`;
  if (notice) return marquee(esc(day.name), `<span role="alert">${esc(notice)}</span>`, tools);
  if (timerEnd) {
    const next = act ? `Rest, then set ${act.mine.length + 1}${act.sets > act.mine.length ? ` of ${act.sets}` : ''}` : 'Rest, then the bell';
    return marquee(`<span class="time" role="timer">${clock()}</span>`, next, '<button data-act="t30">+30 s</button><button data-act="tskip">Skip</button>');
  }
  return marquee(esc(day.name), `${logged.length} of ${total} sets done`, tools);
}

const SHORT: Partial<Record<Muscle, string>> = { hamstrings: 'Hams' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function progressView(): string {
  const split = active(), d = todayISO(), thisWeek = weekStart(d);
  const done = save.sessions.filter((s) => s.done);
  const v = weeklySets(save.sessions, volWeek, save.settings.indirect);
  const rows = MUSCLES.map((m) => ({ name: SHORT[m] ?? cap(m), sets: Math.round(v[m] * 10) / 10 }));
  const chart = towers(rows, TARGETS.low, TARGETS.high);
  const goal = `Gold zone: ${TARGETS.low} to ${TARGETS.high} sets`;
  if (!done.length) {
    return page(marquee('This week', goal), `${chart}<section class="panel empty">${face('ok')}<div><h2>No sets yet</h2><p>${split ? 'Finish a workout and these pucks start climbing.' : 'Pick a split first, then these pucks start climbing.'}</p>
      <button class="gold" data-tab="${split ? 'today' : 'splits'}">${split ? 'Go to Today' : 'Choose a split'}</button></div></section>`);
  }
  const over = rows.filter((r) => r.sets > TARGETS.high).map((r) => r.name);
  const nav = `<button data-act="wk" data-d="-7" aria-label="Previous week">${LEFT}</button><button data-act="wk" data-d="7" ${volWeek >= thisWeek ? 'disabled' : ''} aria-label="Next week">${RIGHT}</button>`;

  let tickets = '';
  if (split) {
    const a = adherence(save, split.perWeek, d), streak = weekStreak(save, split.perWeek, d);
    const cells = Array.from({ length: Math.max(a.done, a.planned) }, (_, i) => ticket(i < a.done)).join('');
    tickets = `<section class="panel"><h3>Workouts, last 4 weeks</h3><div class="pass"><p><b class="huge">${a.done}</b>of ${a.planned} planned<br>${streak ? `${plural(streak, 'full week')} in a row` : 'No full weeks in a row yet'}</p>
      <div class="tix" style="--n:${Math.min(split.perWeek, 6)}">${cells}</div></div></section>`;
  }

  // 16 weeks of light bulbs: one column a week, Monday at the top
  const trained = [...new Set(done.map((s) => s.date))].sort();
  const start = addDays(thisWeek, -7 * 15);
  const recent = trained.filter((x) => x >= start && x <= d);
  const day = lightDay ?? recent[recent.length - 1] ?? d;
  const lit = new Set(trained);
  const bulbs = Array.from({ length: 112 }, (_, i) => {
    const date = addDays(start, i), on = lit.has(date);
    return `<button data-act="light" data-date="${date}" tabindex="-1" class="${on ? 'on' : ''} ${date === day ? 'pick' : ''}" ${date > d ? 'disabled' : ''} aria-label="${fmtDate(date)}: ${on ? 'trained' : 'no workout'}"></button>`;
  }).join('');
  const here = done.filter((s) => s.date === day);
  const detail = here.map((s) => {
    const byEx = new Map<string, LoggedSet[]>();
    for (const x of s.sets) byEx.set(x.ex, [...(byEx.get(x.ex) ?? []), x]);
    return `<p><b>${esc(splitById(s.splitId)?.days[s.dayIdx]?.name ?? 'Workout')}, ${plural(s.sets.length, 'set')}</b></p>${[...byEx].map(([ex, sets]) => `<p>${esc(exName(ex))}: ${fmtSets(sets)}</p>`).join('')}`;
  }).join('') || '<p>No workout that day.</p>';
  const prev = [...recent].reverse().find((x) => x < day), next = recent.find((x) => x > day);
  const lights = `<section class="panel"><h3>Last 16 weeks</h3><div class="lights">${bulbs}</div>
    <div class="daynav"><button data-act="light" data-date="${prev ?? ''}" ${prev ? '' : 'disabled'} aria-label="Previous workout">${LEFT}</button><h3>${fmtDate(day, true)}</h3><button data-act="light" data-date="${next ?? ''}" ${next ? '' : 'disabled'} aria-label="Next workout">${RIGHT}</button></div>
    <div class="detail">${detail}</div></section>`;

  // best set per day for each lift
  const byEx = new Map<string, { date: string; best: number; set: LoggedSet }[]>();
  for (const s of [...done].sort((x, y) => (x.date < y.date ? -1 : 1))) {
    for (const set of s.sets) {
      const arr = byEx.get(set.ex) ?? [], e = e1rm(set.lb, set.reps);
      const cur = arr.find((x) => x.date === s.date);
      if (cur) { if (e > cur.best) { cur.best = e; cur.set = set; } } else arr.push({ date: s.date, best: e, set });
      byEx.set(set.ex, arr);
    }
  }
  const lifts = [...byEx].map(([ex, pts]) => {
    const lo = Math.min(...pts.map((p) => p.best)), hi = Math.max(...pts.map((p) => p.best));
    const y = (b: number) => (hi === lo ? 15 : 27 - ((b - lo) / (hi - lo)) * 24);
    const line = pts.length > 1
      ? `<polyline points="${pts.map((p, i) => `${(3 + (i / (pts.length - 1)) * 64).toFixed(1)},${y(p.best).toFixed(1)}`).join(' ')}"/>`
      : '<circle cx="67" cy="15" r="3"/>';
    const now = pts[pts.length - 1].set;
    return sign('slim', `<b>${esc(exName(ex))}</b><svg class="spark" viewBox="0 0 70 30" aria-hidden="true">${line}</svg><strong>${show(now.lb)} × ${now.reps}</strong>`);
  }).join('');

  return page(marquee(volWeek === thisWeek ? 'This week' : `Week of ${fmtDate(volWeek)}`, goal, nav),
    `${chart}${over.length ? `<p class="over">Past ${TARGETS.high} sets: ${over.join(', ')}. Recovery is the limit there.</p>` : ''}${tickets}${lights}<h2 class="sub">Best set, over time (${save.settings.unit})</h2>${lifts}`);
}

const muscleFreq = (s: Split) => `each muscle ${s.freq.replace('~', 'about ')}`;
function splitsView(): string {
  return page(marquee('Splits', 'How many days can you train?'), SPLITS.map((s) => {
    const on = save.active?.splitId === s.id;
    const text = on
      ? `<h2>${esc(s.name)}</h2><span class="note">Your split now. ${s.perWeek} days, ${muscleFreq(s)}.<br>${s.days.map((x) => esc(x.name)).join(', ')}<br>Since ${fmtDate(save.active!.start)}</span>`
      : `<span class="two-line"><b>${esc(s.name)}</b><small>${s.perWeek} days, ${muscleFreq(s)}</small></span>${RIGHT}`;
    return sign(on ? 'act' : 'tall', text, `data-act="split" data-id="${s.id}"`, 'button');
  }).join(''));
}

// ---- pop-ups: a ticket booth with an awning ----
const GROUPS: [string, Muscle[]][] = [['Chest', ['chest']], ['Back', ['back']], ['Shoulders', ['shoulders']], ['Arms', ['biceps', 'triceps']], ['Quads', ['quads']], ['Hams', ['hamstrings']], ['Glutes', ['glutes']], ['Calves', ['calves']], ['Abs', ['abs']]];

function boothView(b: Booth): string {
  const split = active();
  const t = today(save, split, todayISO());
  switch (b.kind) {
    case 'edit': {
      const ex = t.kind === 'train' ? t.draft!.sets.filter((s) => s.ex === b.ex).indexOf(t.draft!.sets[b.index]) + 1 : 0;
      const row = (f: 'w' | 'r', name: string, v: string, unit: string) => `<div class="stepper"><label for="b-${f}">${name}</label><button class="pm" data-act="bnudge" data-f="${f}" data-d="-1" aria-label="Less">−</button>
        <span><input id="b-${f}" data-b="${f}" inputmode="${f === 'w' ? 'decimal' : 'numeric'}" value="${esc(v)}" autocomplete="off">${unit ? `<small>${unit}</small>` : ''}</span><button class="pm" data-act="bnudge" data-f="${f}" data-d="1" aria-label="More">+</button></div>`;
      const rirs: [string, number | null][] = [['None', null], ['0', 0], ['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5+', 5]];
      return `<h2>${esc(exName(b.ex))}, set ${ex}</h2>${row('w', 'Weight', b.w, save.settings.unit)}${row('r', 'Reps', b.r, '')}
        ${b.err ? `<p class="err" role="alert">${esc(b.err)} To remove this set, tap Delete set.</p>` : ''}
        <h3>Reps left in the tank (optional)</h3>${seg(rirs.map(([label, v]) => ({ label, attrs: `data-act="rir" data-v="${v ?? ''}"`, on: v === b.rir })))}
        <div class="two"><button class="line red" data-act="delset">Delete set</button><button class="gold" data-act="saveset">Save set</button></div>`;
    }
    case 'day': case 'pick': {
      if (!split) return '';
      const cur = t.kind === 'train' ? t.dayIdx : -1;
      const days = seg(split.days.map((d, i) => ({ label: esc(d.name), attrs: `data-act="startday" data-i="${i}"`, on: i === cur })), 'wrap');
      if (b.kind === 'pick' || t.kind !== 'train') return `<h2>Which workout?</h2><div class="gap"></div>${days}<button class="line wide" data-act="close">Cancel</button>`;
      const { day, logged, total } = workout(split, t);
      return `<h2>${esc(day.name)}</h2><p class="soft">${logged.length} of ${total} sets done</p><div class="list"><button data-act="addex">Add a lift ${RIGHT}</button></div>
        <h3>Swap to another day</h3>${days}<p class="soft">Sets you've logged today stay logged.</p>
        <button class="gold wide" data-act="finish" ${logged.length ? '' : 'disabled'}>Finish workout now</button>`;
    }
    case 'add': {
      const here = new Set(split && t.kind === 'train' ? workout(split, t).lifts.map((l) => l.ex) : []);
      const items = Object.entries(EXERCISES).filter(([, e]) => GROUPS[addGroup][1].includes(e.primary));
      return `<h2>Add a lift</h2><p class="soft">Just for today</p>${seg(GROUPS.map(([label], i) => ({ label, attrs: `data-act="group" data-i="${i}"`, on: i === addGroup })), 'wrap thirds')}
        <div class="list">${items.map(([id, e]) => `<button data-act="lift" data-ex="${id}">${esc(e.name)} <small>${here.has(id) ? "in today's list" : 'add'}</small></button>`).join('')}</div>
        <button class="line wide" data-act="close">Cancel</button>`;
    }
    case 'split': {
      const s = splitById(b.id)!, on = save.active?.splitId === s.id;
      const short = shortMuscles(s, save.settings.indirect);
      const warn = short.length ? `<p class="err">Even a full week won't reach ${TARGETS.low} sets for ${short.length > 6 ? `${short.length} of ${MUSCLES.length} muscles` : short.join(', ')}.</p>` : '';
      return `<h2>${esc(s.name)}</h2><p class="soft">${s.perWeek} days a week, ${muscleFreq(s)}. ${esc(s.level)}.</p><p>${esc(s.blurb)}</p><p><b>${s.days.map((d) => esc(d.name)).join(', ')}</b></p>${warn}
        ${on ? '<button class="gold wide" data-act="close">Done</button>' : `<div class="stepper"><label for="f-start">Start date</label><input type="date" class="line" id="f-start" value="${todayISO()}"></div>
        <p class="soft">Your old workouts stay in your history.</p><div class="two"><button class="line" data-act="close">Cancel</button><button class="gold" data-act="confirmuse">Start split</button></div>`}`;
    }
    case 'settings': {
      const s = save.settings;
      const opts = (k: string, cur: unknown, list: [string, string][]) => seg(list.map(([v, label]) => ({ label, attrs: `data-act="set" data-k="${k}" data-v="${v}"`, on: String(cur) === v })));
      return `<h2>Settings</h2>
        <h3>If I miss a day</h3>${opts('mode', s.mode, [['rotation', 'Pick up where I left off'], ['calendar', 'Skip it']])}
        <h3>Weight</h3>${opts('unit', s.unit, [['lb', 'lb'], ['kg', 'kg']])}
        <h3>Rest timer</h3>${opts('restSec', s.restSec, [['0', 'Off'], ['60', '1:00'], ['90', '1:30'], ['120', '2:00'], ['180', '3:00']])}
        <h3>Indirect sets count as</h3>${opts('indirect', s.indirect, [['0', '0'], ['0.5', 'Half'], ['1', '1']])}
        <h3>Sounds</h3>${opts('sound', s.sound, [['true', 'On'], ['false', 'Off']])}
        <h3>Backup: ${plural(save.sessions.filter((x) => x.done).length, 'workout')} on this device</h3>${seg([{ label: 'Save a copy', attrs: 'data-act="export"' }, { label: 'Load a copy', attrs: 'data-act="import"' }])}
        <div class="two"><button class="line red" data-act="reset">Delete all</button><button class="gold" data-act="close">Done</button></div>
        <p class="soft build">Build ${__BUILD__}</p>`;
    }
    case 'reset': {
      const n = plural(save.sessions.filter((x) => x.done).length, 'workout');
      return `<h2>Delete everything?</h2><p>This removes ${n} and your settings from this device. It can't be undone.</p>
        <div class="stack"><button class="gold" data-act="export">Save a copy first</button><button class="line" data-act="close">Keep everything</button><button class="line red" data-act="wipe">Delete ${n}</button></div>`;
    }
    case 'import':
      return `<h2>Replace this device's workouts?</h2><p><b>On this device:</b> ${describeSave(save)}</p><p><b>In the file:</b> ${describeSave(b.next)}</p>
        <div class="two"><button class="line" data-act="close">Cancel</button><button class="gold" data-act="doimport">Replace</button></div>`;
    case 'badfile':
      return `<h2>That file didn't load</h2><p>Nothing on this device changed. Look for a file named like split-squad-${todayISO()}.json.</p><p class="soft">Reason: ${esc(b.why)}</p>
        <div class="stack"><button class="gold" data-act="import">Choose another file</button><button class="line" data-act="close">Cancel</button></div>`;
  }
}

// ---- rest timer ----
function startTimer(): void {
  if (!save.settings.restSec) return;
  timerEnd = Date.now() + save.settings.restSec * 1000;
  clearInterval(timerId);
  timerId = window.setInterval(tick, 250);
}
function stopTimer(): void { timerEnd = 0; clearInterval(timerId); }

function refreshSign(): void {
  const el = document.getElementById('sign');
  if (el) el.innerHTML = todaySign();
}

function say(text: string): void {
  notice = text;
  clearTimeout(noticeId);
  noticeId = window.setTimeout(() => { notice = ''; refreshSign(); }, 3500);
  refreshSign();
}

function tick(): void {
  const label = app.querySelector('.tabs [data-tab="today"] span');
  if (timerEnd && timerEnd <= Date.now()) {
    stopTimer();
    if (save.settings.sound) beep();
    navigator.vibrate?.([200, 100, 200]);
    say('Rest over, next set!');
  }
  // On other tabs the countdown shows on the Today ticket.
  if (label) label.textContent = timerEnd && tab !== 'today' ? clock() : 'Today';
  if (!timerEnd) return;
  const time = app.querySelector('#sign .time');
  if (time) time.textContent = clock();
  else if (!notice) refreshSign();
}

// ---- confetti ----
function confetti(): void {
  const box = document.createElement('div');
  box.className = 'confetti';
  box.innerHTML = Array.from({ length: 40 }, (_, i) =>
    `<i class="c${i % 4}" style="left:${Math.random() * 100}%;animation-delay:${Math.random() * 0.4}s"></i>`).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2400);
}

// ---- events ----
const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = 'application/json,.json';
fileInput.hidden = true;
document.body.appendChild(fileInput);
fileInput.addEventListener('change', async () => {
  const file = fileInput.files?.[0];
  if (!file) return;
  try {
    booth = { kind: 'import', next: validateSave(JSON.parse(await file.text())) };
  } catch (err) {
    booth = { kind: 'badfile', why: err instanceof SyntaxError ? "It isn't a JSON file." : (err as Error).message };
  }
  fileInput.value = '';
  render();
});

function exportSave(): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' }));
  a.download = `split-squad-${todayISO()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const nudged = (v: string, f: string, d: number) => String(Math.max(f === 'r' ? 1 : 0, Math.round(((parse(v) || 0) + d * (f === 'w' ? step() : 1)) * 10) / 10));

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tab],[data-act]');
  if (!el) return;
  if (el.dataset.tab) {
    tab = el.dataset.tab as Tab;
    booth = null;
    render();
    return;
  }
  const split = active();
  const t = today(save, split, todayISO());
  const draft = t.kind === 'train' ? t.draft : null;
  const i = Number(el.dataset.i);
  switch (el.dataset.act!) {
    case 'close': booth = null; render(); break;
    case 'settings': booth = { kind: 'settings' }; render(); break;
    case 'day': booth = { kind: 'day' }; render(); break;
    case 'pickday': booth = { kind: 'pick' }; render(); break;
    case 'addex': booth = { kind: 'add' }; render(); break;
    case 'group': addGroup = i; render(); break;
    case 'lift': picked = el.dataset.ex!; booth = null; render(); break;
    case 'nudge': {
      if (!entry) break;
      const f = el.dataset.f as 'w' | 'r';
      entry[f] = nudged(entry[f], f, Number(el.dataset.d));
      const input = app.querySelector<HTMLInputElement>(`.globe [data-f="${f}"]`)!;
      input.value = entry[f];
      input.classList.toggle('long', entry[f].length > 4);
      break;
    }
    case 'log': {
      if (!split || t.kind !== 'train' || !entry) break;
      const { act } = workout(split, t);
      const set = readSet(entry.w, entry.r);
      if (!act) break;
      if (typeof set === 'string') { say(set); break; }
      ensureDraft(t.dayIdx).sets.push({ ex: act.ex, ...set, rir: null });
      const w = workout(split, today(save, split, todayISO()) as Today & { kind: 'train' });
      const planLeft = w.lifts.some((l) => l.mine.length < l.sets);
      if (act.sets ? act.mine.length + 1 >= act.sets : !planLeft) picked = null;
      notice = '';
      if (save.settings.sound) pop();
      startTimer();
      commit();
      break;
    }
    case 'edit': {
      const s = draft?.sets[i];
      if (s) { booth = { kind: 'edit', ex: s.ex, index: i, w: String(show(s.lb)), r: String(s.reps), rir: s.rir, err: '' }; render(); }
      break;
    }
    case 'bnudge': {
      if (booth?.kind !== 'edit') break;
      const f = el.dataset.f as 'w' | 'r';
      booth[f] = nudged(booth[f], f, Number(el.dataset.d));
      app.querySelector<HTMLInputElement>(`[data-b="${f}"]`)!.value = booth[f];
      break;
    }
    case 'rir': if (booth?.kind === 'edit') { booth.rir = el.dataset.v === '' ? null : Number(el.dataset.v); render(); } break;
    case 'saveset': {
      if (booth?.kind !== 'edit' || !draft) break;
      const set = readSet(booth.w, booth.r);
      if (typeof set === 'string') { booth.err = set; render(); break; }
      const old = draft.sets[booth.index];
      // Keep the exact stored weight if the shown number wasn't changed (kg rounding).
      draft.sets[booth.index] = { ex: booth.ex, ...set, lb: booth.w === String(show(old.lb)) ? old.lb : set.lb, rir: booth.rir };
      booth = null; entry = null;
      commit();
      break;
    }
    case 'delset':
      if (booth?.kind === 'edit' && draft) draft.sets.splice(booth.index, 1);
      booth = null; entry = null;
      commit();
      break;
    case 'finish':
      if (!draft?.sets.length) break;
      draft.done = true;
      stopTimer();
      booth = null; picked = null; entry = null; notice = '';
      commit();
      confetti();
      if (save.settings.sound) fanfare();
      break;
    case 'startday':
      ensureDraft(i).dayIdx = i;
      booth = null; picked = null; entry = null;
      commit();
      break;
    case 'split': booth = { kind: 'split', id: el.dataset.id! }; render(); break;
    case 'confirmuse': {
      if (booth?.kind !== 'split') break;
      const start = (document.getElementById('f-start') as HTMLInputElement).value || todayISO();
      closeDrafts(save, () => true);
      save.active = { splitId: booth.id, start };
      booth = null; picked = null; entry = null; tab = 'today';
      commit();
      break;
    }
    case 'wk': volWeek = addDays(volWeek, Number(el.dataset.d)); render(); break;
    case 'light': lightDay = el.dataset.date!; render(); break;
    case 't30': timerEnd += 30_000; tick(); break;
    case 'tskip': stopTimer(); refreshSign(); break;
    case 'set': {
      const k = el.dataset.k!, v = el.dataset.v!, s = save.settings;
      if (k === 'mode') s.mode = v as typeof s.mode;
      if (k === 'unit') { s.unit = v as typeof s.unit; entry = null; }
      if (k === 'restSec') s.restSec = Number(v);
      if (k === 'indirect') s.indirect = Number(v);
      if (k === 'sound') s.sound = v === 'true';
      commit();
      break;
    }
    case 'export': exportSave(); break;
    case 'import': fileInput.click(); break;
    case 'doimport':
      if (booth?.kind !== 'import') break;
      save = booth.next;
      closeDrafts(save, (s) => s.date < todayISO());
      booth = null; picked = null; entry = null; lightDay = null;
      stopTimer();
      commit();
      break;
    case 'reset': booth = { kind: 'reset' }; render(); break;
    case 'wipe':
      localStorage.removeItem('split-squad-save');
      save = load();
      booth = null; picked = null; entry = null; lightDay = null; tab = 'today';
      stopTimer();
      render();
      break;
  }
});

document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.dataset.f && entry) { entry[el.dataset.f as 'w' | 'r'] = el.value; el.classList.toggle('long', el.value.length > 4); }
  if (el.dataset.b && booth?.kind === 'edit') booth[el.dataset.b as 'w' | 'r'] = el.value;
});
document.addEventListener('focusin', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.matches?.('[data-f],[data-b]') && el.tagName === 'INPUT') el.select();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && booth) { booth = null; render(); }
  if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') (e.target as HTMLElement).blur();
});

/** Yesterday's forgotten workout still counts, and the date may have changed overnight. */
function wake(): void {
  if (closeDrafts(save, (s) => s.date < todayISO())) store(save);
  if (!booth) render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
window.addEventListener('resize', layout);
document.fonts?.ready.then(layout);

wake();

if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
