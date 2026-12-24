// Save format and import validation. Weights are always stored in lb.

export const SAVE_VERSION = 1;

export interface LoggedSet { ex: string; lb: number; reps: number; rir: number | null }
export interface Session {
  id: string;
  date: string; // YYYY-MM-DD, local
  splitId: string;
  dayIdx: number;
  sets: LoggedSet[];
  done: boolean;
}
export interface Settings {
  mode: 'rotation' | 'calendar';
  unit: 'lb' | 'kg';
  indirect: number;
  restSec: number;
  sound: boolean;
}
export interface Active { splitId: string; start: string }
export interface Save {
  v: number;
  settings: Settings;
  active: Active | null;
  sessions: Session[];
}

export const defaultSave = (): Save => ({
  v: SAVE_VERSION,
  settings: { mode: 'rotation', unit: 'lb', indirect: 0.5, restSec: 120, sound: true },
  active: null,
  sessions: [],
});

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const num = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** Returns a clean Save or throws an Error saying what is wrong. Never trusts the file. */
export function validateSave(raw: unknown): Save {
  if (!isObj(raw)) throw new Error('Not a Split-Squad save (not an object).');
  if (raw.v !== SAVE_VERSION) throw new Error(`Unknown save version: ${String(raw.v)}.`);
  const s = raw.settings;
  if (!isObj(s)) throw new Error('Missing settings.');
  if (s.mode !== 'rotation' && s.mode !== 'calendar') throw new Error('Bad settings.mode.');
  if (s.unit !== 'lb' && s.unit !== 'kg') throw new Error('Bad settings.unit.');
  if (!num(s.indirect) || s.indirect < 0 || s.indirect > 1) throw new Error('Bad settings.indirect.');
  if (!num(s.restSec) || s.restSec < 0) throw new Error('Bad settings.restSec.');
  if (typeof s.sound !== 'boolean') throw new Error('Bad settings.sound.');

  let active: Active | null = null;
  if (raw.active !== null) {
    const a = raw.active;
    if (!isObj(a) || typeof a.splitId !== 'string' || typeof a.start !== 'string' || !DATE.test(a.start)) throw new Error('Bad active split.');
    active = { splitId: a.splitId, start: a.start };
  }

  if (!Array.isArray(raw.sessions)) throw new Error('Missing sessions.');
  const sessions = raw.sessions.map((x, i): Session => {
    if (!isObj(x)) throw new Error(`Session ${i} is not an object.`);
    if (typeof x.id !== 'string' || typeof x.date !== 'string' || !DATE.test(x.date)) throw new Error(`Session ${i}: bad id or date.`);
    if (typeof x.splitId !== 'string' || !num(x.dayIdx) || typeof x.done !== 'boolean') throw new Error(`Session ${i}: bad split, day or done.`);
    if (!Array.isArray(x.sets)) throw new Error(`Session ${i}: bad sets.`);
    const sets = x.sets.map((t, j): LoggedSet => {
      if (!isObj(t) || typeof t.ex !== 'string' || !num(t.lb) || !num(t.reps) || !(t.rir === null || num(t.rir))) {
        throw new Error(`Session ${i}, set ${j}: bad set.`);
      }
      return { ex: t.ex, lb: t.lb, reps: t.reps, rir: t.rir as number | null };
    });
    return { id: x.id, date: x.date, splitId: x.splitId, dayIdx: x.dayIdx, sets, done: x.done };
  });

  return {
    v: SAVE_VERSION,
    settings: { mode: s.mode, unit: s.unit, indirect: s.indirect, restSec: s.restSec, sound: s.sound },
    active,
    sessions,
  };
}

/**
 * Closes workouts that were never finished: ones with sets count as done, empty ones are dropped.
 * Returns true if anything changed.
 */
export function closeDrafts(save: Save, isOld: (s: Session) => boolean): boolean {
  const old = save.sessions.filter((s) => !s.done && isOld(s));
  if (!old.length) return false;
  for (const s of old) s.done = s.sets.length > 0;
  save.sessions = save.sessions.filter((s) => s.done || !old.includes(s));
  return true;
}

/** Short description for the import confirm: file vs device. */
export function describeSave(s: Save): string {
  const done = s.sessions.filter((x) => x.done);
  const dates = done.map((x) => x.date).sort();
  const sets = done.reduce((n, x) => n + x.sets.length, 0);
  const range = dates.length ? `${dates[0]} to ${dates[dates.length - 1]}` : 'nothing logged';
  return `${done.length} workout${done.length === 1 ? '' : 's'}, ${sets} set${sets === 1 ? '' : 's'}, ${range}`;
}
