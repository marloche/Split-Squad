// Preset splits. Edit freely.
// `week` is Monday..Sunday for the "follow the calendar" mode: a day index, or null for rest.
// In "rotation continues" mode only the order of `days` matters.

export interface PlannedExercise { ex: string; sets: number; reps: string }
export interface SplitDay { name: string; items: PlannedExercise[] }
export interface Split {
  id: string;
  name: string;
  perWeek: number;
  freq: string; // how often each muscle is hit per week
  level: string;
  blurb: string;
  week: (number | null)[];
  days: SplitDay[];
}

const p = (ex: string, sets: number, reps: string): PlannedExercise => ({ ex, sets, reps });

const FULL_A: SplitDay = { name: 'Full Body A', items: [p('squat', 3, '6-10'), p('bench', 3, '6-10'), p('row', 3, '8-12'), p('rdl', 2, '8-12'), p('lateral', 2, '12-20'), p('curl', 2, '10-15')] };
const FULL_B: SplitDay = { name: 'Full Body B', items: [p('legpress', 3, '10-15'), p('ohp', 3, '6-10'), p('pulldown', 3, '8-12'), p('legcurl', 2, '10-15'), p('incline', 2, '8-12'), p('pushdown', 2, '10-15')] };
const FULL_C: SplitDay = { name: 'Full Body C', items: [p('lunge', 3, '8-12'), p('incline', 3, '8-12'), p('cablerow', 3, '10-12'), p('hipthrust', 2, '8-12'), p('calf', 3, '10-15'), p('crunch', 2, '10-15')] };

const UPPER_A: SplitDay = { name: 'Upper A', items: [p('bench', 5, '6-10'), p('row', 4, '6-10'), p('ohp', 3, '8-12'), p('pulldown', 3, '8-12'), p('curl', 2, '10-15'), p('pushdown', 2, '10-15')] };
const LOWER_A: SplitDay = { name: 'Lower A', items: [p('squat', 4, '6-10'), p('rdl', 3, '8-10'), p('legext', 3, '10-15'), p('legcurl', 3, '10-15'), p('calf', 5, '10-15'), p('crunch', 5, '10-15')] };
const UPPER_B: SplitDay = { name: 'Upper B', items: [p('incline', 5, '8-12'), p('pullup', 4, '6-10'), p('lateral', 4, '12-20'), p('cablerow', 3, '10-12'), p('hammer', 3, '10-15'), p('skull', 3, '10-15')] };
const LOWER_B: SplitDay = { name: 'Lower B', items: [p('legpress', 4, '10-15'), p('hipthrust', 3, '8-12'), p('lunge', 3, '10-12'), p('legcurl', 3, '10-15'), p('calf', 5, '10-15'), p('legraise', 5, '10-15')] };

const PUSH: SplitDay = { name: 'Push', items: [p('bench', 4, '6-10'), p('ohp', 3, '8-12'), p('incline', 3, '8-12'), p('lateral', 4, '12-20'), p('pushdown', 3, '10-15'), p('skull', 2, '10-15')] };
const PULL: SplitDay = { name: 'Pull', items: [p('pullup', 4, '6-10'), p('row', 3, '8-10'), p('cablerow', 3, '10-12'), p('rearfly', 3, '12-20'), p('curl', 3, '10-15'), p('hammer', 2, '10-15')] };
const LEGS: SplitDay = { name: 'Legs', items: [p('squat', 4, '6-10'), p('rdl', 3, '8-10'), p('legpress', 3, '10-15'), p('legcurl', 3, '10-15'), p('hipthrust', 2, '8-12'), p('calf', 5, '10-15'), p('crunch', 5, '10-15')] };

const CHEST: SplitDay = { name: 'Chest', items: [p('bench', 4, '6-10'), p('incline', 4, '8-12'), p('fly', 4, '12-15'), p('crunch', 3, '10-15')] };
const BACK: SplitDay = { name: 'Back', items: [p('pullup', 4, '6-10'), p('row', 4, '8-10'), p('cablerow', 4, '10-12'), p('pulldown', 3, '10-12')] };
const SHOULDERS: SplitDay = { name: 'Shoulders', items: [p('ohp', 4, '6-10'), p('lateral', 5, '12-20'), p('rearfly', 4, '12-20'), p('legraise', 3, '10-15')] };
const ARMS: SplitDay = { name: 'Arms', items: [p('curl', 4, '10-15'), p('pushdown', 4, '10-15'), p('hammer', 3, '10-15'), p('skull', 3, '10-15')] };
const BRO_LEGS: SplitDay = { name: 'Legs', items: [p('squat', 4, '6-10'), p('legpress', 3, '10-15'), p('rdl', 4, '8-10'), p('legcurl', 3, '10-15'), p('calf', 5, '10-15')] };

export const SPLITS: Split[] = [
  { id: 'full3', name: 'Full Body', perWeek: 3, freq: '3x', level: 'Beginner', blurb: 'Every muscle, every session. Simple, flexible, and forgiving of missed days.', week: [0, null, 1, null, 2, null, null], days: [FULL_A, FULL_B, FULL_C] },
  { id: 'ul4', name: 'Upper / Lower', perWeek: 4, freq: '2x', level: 'Any (safe default)', blurb: 'Each muscle twice a week with enough room to hit 10-20 sets. The all-rounder.', week: [0, 1, null, 2, 3, null, null], days: [UPPER_A, LOWER_A, UPPER_B, LOWER_B] },
  { id: 'ppl3', name: 'Push / Pull / Legs', perWeek: 3, freq: '1x', level: 'Busy weeks', blurb: 'Three days, one hit per muscle. Hard to get 10+ sets for everything.', week: [0, null, 1, null, 2, null, null], days: [PUSH, PULL, LEGS] },
  { id: 'ppl6', name: 'PPL x2', perWeek: 6, freq: '2x', level: 'Advanced', blurb: 'Lots of volume, lots of gym time. Great if you can recover from it.', week: [0, 1, 2, 0, 1, 2, null], days: [PUSH, PULL, LEGS] },
  { id: 'bro5', name: 'Bro Split', perWeek: 5, freq: '1x', level: 'Any, if volume is met', blurb: 'One muscle group a day. Works if the weekly sets add up; check Progress.', week: [0, 1, 2, 3, 4, null, null], days: [CHEST, BACK, SHOULDERS, ARMS, BRO_LEGS] },
  { id: 'hybrid5', name: 'Upper / Lower + PPL', perWeek: 5, freq: '~2x', level: 'Intermediate', blurb: 'Upper and Lower early in the week, then Push, Pull, Legs. Five days, about 2x per muscle.', week: [0, 1, null, 2, 3, 4, null], days: [UPPER_A, LOWER_A, PUSH, PULL, LEGS] },
];

export const splitById = (id: string): Split | undefined => SPLITS.find((s) => s.id === id);
