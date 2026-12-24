import { EXERCISES, MUSCLES, type Muscle } from '../data/exercises.ts';
import { HARD_RIR_MAX, TARGETS } from '../data/targets.ts';
import type { Split } from '../data/splits.ts';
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

/** Muscles a perfect week of this split still leaves under the low target. */
export function shortMuscles(split: Split, indirect: number): Muscle[] {
  const v = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  for (const dayIdx of split.week) {
    if (dayIdx === null) continue;
    for (const it of split.days[dayIdx].items) {
      const ex = EXERCISES[it.ex];
      v[ex.primary] += it.sets;
      for (const m of ex.secondary) v[m] += it.sets * indirect;
    }
  }
  return MUSCLES.filter((m) => v[m] < TARGETS.low);
}

export type Band = 'under' | 'in' | 'high';
export const band = (n: number): Band => (n < TARGETS.low ? 'under' : n > TARGETS.high ? 'high' : 'in');

/** Estimated 1-rep max (Epley). Used only to chart progress, not as a training number. */
export const e1rm = (lb: number, reps: number): number => (reps <= 1 ? lb : lb * (1 + reps / 30));
