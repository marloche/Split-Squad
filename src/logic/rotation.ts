import type { Split } from '../data/splits.ts';
import type { Save, Session } from './save.ts';
import { weekday } from './dates.ts';

export type Today =
  | { kind: 'none' } // no active split
  | { kind: 'train'; dayIdx: number; draft: Session | null }
  | { kind: 'done'; session: Session; nextIdx: number }
  | { kind: 'rest'; nextIdx: number };

/** Finished sessions of the active split since it started, oldest first. */
export function activeHistory(save: Save): Session[] {
  const a = save.active;
  if (!a) return [];
  return save.sessions
    .filter((s) => s.done && s.splitId === a.splitId && s.date >= a.start)
    .sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
}

/**
 * Rotation mode: the session after the last finished one, whatever the date. A missed day
 * does not skip a session. Switching splits starts over at day 0.
 */
export function nextInRotation(save: Save, split: Split, before?: string): number {
  const hist = activeHistory(save).filter((s) => before === undefined || s.date < before);
  if (!hist.length) return 0;
  return (hist[hist.length - 1].dayIdx + 1) % split.days.length;
}

/** Calendar mode: the next weekday slot that is not rest, starting after `date`. */
function nextOnCalendar(split: Split, date: string): number {
  const w = weekday(date);
  for (let i = 1; i <= 7; i++) {
    const idx = split.week[(w + i) % 7];
    if (idx !== null && idx !== undefined) return idx;
  }
  return 0;
}

export function today(save: Save, split: Split | undefined, date: string): Today {
  if (!save.active || !split) return { kind: 'none' };
  const draft = save.sessions.find((s) => !s.done && s.date === date && s.splitId === split.id) ?? null;
  if (draft) return { kind: 'train', dayIdx: draft.dayIdx, draft };
  const doneToday = activeHistory(save).filter((s) => s.date === date);
  if (doneToday.length) {
    const last = doneToday[doneToday.length - 1];
    const nextIdx = save.settings.mode === 'rotation'
      ? (last.dayIdx + 1) % split.days.length
      : nextOnCalendar(split, date);
    return { kind: 'done', session: last, nextIdx };
  }
  if (save.settings.mode === 'rotation') return { kind: 'train', dayIdx: nextInRotation(save, split, date), draft: null };
  const idx = split.week[weekday(date)];
  if (idx === null || idx === undefined) return { kind: 'rest', nextIdx: nextOnCalendar(split, date) };
  return { kind: 'train', dayIdx: idx, draft: null };
}

/** The next `n` day indexes after `from`, for the "up next" strip. */
export function upNext(split: Split, from: number, n: number): number[] {
  return Array.from({ length: n }, (_, i) => (from + 1 + i) % split.days.length);
}
