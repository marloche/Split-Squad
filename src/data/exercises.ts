// Exercise library. Edit freely: `primary` gets 1 set per set done, each `secondary` muscle gets
// the indirect weight from Settings (0.5 by default).

export const MUSCLES = [
  'chest', 'back', 'shoulders', 'biceps', 'triceps',
  'quads', 'hamstrings', 'glutes', 'calves', 'abs',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export interface Exercise {
  name: string;
  primary: Muscle;
  secondary: Muscle[];
}

export const EXERCISES: Record<string, Exercise> = {
  bench: { name: 'Bench Press', primary: 'chest', secondary: ['triceps', 'shoulders'] },
  incline: { name: 'Incline DB Press', primary: 'chest', secondary: ['shoulders', 'triceps'] },
  fly: { name: 'Cable Fly', primary: 'chest', secondary: [] },
  ohp: { name: 'Overhead Press', primary: 'shoulders', secondary: ['triceps'] },
  lateral: { name: 'Lateral Raise', primary: 'shoulders', secondary: [] },
  rearfly: { name: 'Rear Delt Fly', primary: 'shoulders', secondary: ['back'] },
  row: { name: 'Barbell Row', primary: 'back', secondary: ['biceps'] },
  pulldown: { name: 'Lat Pulldown', primary: 'back', secondary: ['biceps'] },
  pullup: { name: 'Pull-Up', primary: 'back', secondary: ['biceps'] },
  cablerow: { name: 'Seated Cable Row', primary: 'back', secondary: ['biceps'] },
  curl: { name: 'DB Curl', primary: 'biceps', secondary: [] },
  hammer: { name: 'Hammer Curl', primary: 'biceps', secondary: [] },
  pushdown: { name: 'Triceps Pushdown', primary: 'triceps', secondary: [] },
  skull: { name: 'Overhead Triceps Ext.', primary: 'triceps', secondary: [] },
  squat: { name: 'Back Squat', primary: 'quads', secondary: ['glutes'] },
  legpress: { name: 'Leg Press', primary: 'quads', secondary: ['glutes'] },
  lunge: { name: 'Walking Lunge', primary: 'quads', secondary: ['glutes'] },
  legext: { name: 'Leg Extension', primary: 'quads', secondary: [] },
  rdl: { name: 'Romanian Deadlift', primary: 'hamstrings', secondary: ['glutes', 'back'] },
  legcurl: { name: 'Leg Curl', primary: 'hamstrings', secondary: [] },
  hipthrust: { name: 'Hip Thrust', primary: 'glutes', secondary: ['hamstrings'] },
  calf: { name: 'Calf Raise', primary: 'calves', secondary: [] },
  crunch: { name: 'Cable Crunch', primary: 'abs', secondary: [] },
  legraise: { name: 'Hanging Leg Raise', primary: 'abs', secondary: [] },
};
