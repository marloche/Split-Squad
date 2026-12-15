import { EXERCISES, MUSCLES, type Muscle } from '../data/exercises.ts';
import { HARD_RIR_MAX, TARGETS } from '../data/targets.ts';
import type { LoggedSet, Session } from './save.ts';
import { addDays } from './dates.ts';

export const isHard = (s: LoggedSet): boolean => s.rir === null || s.rir <= HARD_RIR_MAX;

/** Hard sets per muscle for finished sessions in [weekStart, weekStart + 7). */
export function weeklySets(sessions: Session[], weekStart: string, indirect: number): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  const end = addDays(weekStart, 7);
  for (const s of sessions) {
    if (!s.done || s.date < weekStart || s.date >= end) continue;
    for (const set of s.sets) {
      const ex = EXERCISES[set.ex];
      if (!ex || !isHard(set)) continue;
      out[ex.primary] += 1;
      for (const m of ex.secondary) out[m] += indirect;
    }
  }
  return out;
}

export type Band = 'under' | 'in' | 'high';
export const band = (n: number): Band => (n < TARGETS.low ? 'under' : n > TARGETS.high ? 'high' : 'in');

/** Estimated 1-rep max (Epley). Used only to chart progress, not as a training number. */
export const e1rm = (lb: number, reps: number): number => (reps <= 1 ? lb : lb * (1 + reps / 30));
