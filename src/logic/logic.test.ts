import { describe, expect, it } from 'vitest';
import { splitById } from '../data/splits.ts';
import { defaultSave, validateSave, describeSave, closeDrafts, type Save, type Session } from './save.ts';
import { today, nextInRotation, upNext } from './rotation.ts';
import { weeklySets, band, shortMuscles } from './volume.ts';
import { adherence, weekStreak } from './adherence.ts';
import { weekday, weekStart, addDays } from './dates.ts';

const ul = splitById('ul4')!;
let n = 0;
const sess = (date: string, dayIdx: number, extra: Partial<Session> = {}): Session =>
  ({ id: `s${n++}`, date, splitId: 'ul4', dayIdx, sets: [], done: true, ...extra });
const withSave = (sessions: Session[], patch: Partial<Save> = {}): Save =>
  ({ ...defaultSave(), active: { splitId: 'ul4', start: '2026-12-01' }, sessions, ...patch });

describe('dates', () => {
  it('Monday is 0 and weeks start on Monday', () => {
    expect(weekday('2026-12-14')).toBe(0);
    expect(weekday('2026-12-20')).toBe(6);
    expect(weekStart('2026-12-17')).toBe('2026-12-14');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('rotation', () => {
  it('starts at day 0 with no history', () => {
    expect(today(withSave([]), ul, '2026-12-01')).toEqual({ kind: 'train', dayIdx: 0, draft: null });
  });

  it('advances after a finished session and wraps around', () => {
    expect(nextInRotation(withSave([sess('2026-12-01', 0)]), ul)).toBe(1);
    expect(nextInRotation(withSave([sess('2026-12-01', 3)]), ul)).toBe(0);
  });

  it('a missed day does not skip a session', () => {
    const s = withSave([sess('2026-12-01', 0)]);
    // 5 days later with nothing logged: still Lower A (1)
    expect(today(s, ul, '2026-12-06')).toMatchObject({ kind: 'train', dayIdx: 1 });
  });

  it('shows done after finishing today, with the next session', () => {
    const t = today(withSave([sess('2026-12-02', 1)]), ul, '2026-12-02');
    expect(t).toMatchObject({ kind: 'done', nextIdx: 2 });
  });

  it('an unfinished draft today wins', () => {
    const draft = sess('2026-12-03', 3, { done: false });
    expect(today(withSave([sess('2026-12-02', 1), draft]), ul, '2026-12-03')).toMatchObject({ kind: 'train', dayIdx: 3, draft });
  });

  it('switching splits mid-week starts the new split at day 0', () => {
    const s = withSave(
      [sess('2026-12-14', 0), sess('2026-12-15', 1)],
      { active: { splitId: 'ppl3', start: '2026-12-16' } },
    );
    expect(today(s, splitById('ppl3')!, '2026-12-16')).toMatchObject({ kind: 'train', dayIdx: 0 });
  });

  it('ignores sessions from before the split started', () => {
    const s = withSave([sess('2026-11-20', 0)], { active: { splitId: 'ul4', start: '2026-12-01' } });
    expect(nextInRotation(s, ul)).toBe(0);
  });

  it('calendar mode follows the weekday and shows rest days', () => {
    const s = withSave([]);
    s.settings.mode = 'calendar';
    expect(today(s, ul, '2026-12-14')).toMatchObject({ kind: 'train', dayIdx: 0 }); // Mon
    expect(today(s, ul, '2026-12-16')).toMatchObject({ kind: 'rest', nextIdx: 2 }); // Wed rest, Thu = Upper B
    expect(today(s, ul, '2026-12-19')).toMatchObject({ kind: 'rest', nextIdx: 0 }); // Sat rest, Mon next
  });

  it('upNext wraps', () => {
    expect(upNext(ul, 2, 3)).toEqual([3, 0, 1]);
  });
});

describe('weekly volume', () => {
  const set = (ex: string, rir: number | null = null) => ({ ex, lb: 100, reps: 8, rir });

  it('counts primary 1 and secondary at the indirect weight', () => {
    const v = weeklySets([sess('2026-12-15', 0, { sets: [set('bench'), set('bench')] })], '2026-12-14', 0.5);
    expect(v.chest).toBe(2);
    expect(v.triceps).toBe(1);
    expect(v.shoulders).toBe(1);
    expect(v.back).toBe(0);
  });

  it('skips easy sets, drafts, other weeks and unknown exercises', () => {
    const v = weeklySets([
      sess('2026-12-15', 0, { sets: [set('curl', 6), set('curl', 2), set('nope')] }),
      sess('2026-12-16', 0, { sets: [set('curl')], done: false }),
      sess('2026-12-21', 0, { sets: [set('curl')] }),
      sess('2026-12-13', 0, { sets: [set('curl')] }),
    ], '2026-12-14', 0.5);
    expect(v.biceps).toBe(1);
  });

  it('bands at 10 and 20', () => {
    expect([band(9.5), band(10), band(20), band(20.5)]).toEqual(['under', 'in', 'in', 'high']);
  });
});

describe('adherence', () => {
  it('counts unique session dates against the plan since the start', () => {
    const s = withSave([sess('2026-12-01', 0), sess('2026-12-01', 1), sess('2026-12-03', 1)], { active: { splitId: 'ul4', start: '2026-12-01' } });
    const a = adherence(s, 4, '2026-12-07'); // 7 days, 4 planned, 2 dates
    expect(a).toEqual({ done: 2, planned: 4, pct: 0.5 });
  });

  it('streak counts met weeks and the current week only once met', () => {
    const s = withSave([
      ...['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05'].map((d) => sess(d, 0)),
      ...['2026-12-08', '2026-12-09', '2026-12-11', '2026-12-12'].map((d) => sess(d, 0)),
      sess('2026-12-15', 0),
    ]);
    expect(weekStreak(s, 4, '2026-12-16')).toBe(2);
  });
});

describe('import validation', () => {
  it('round-trips a valid save', () => {
    const s = withSave([sess('2026-12-01', 0, { sets: [{ ex: 'bench', lb: 135, reps: 8, rir: 2 }] })]);
    expect(validateSave(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(describeSave(s)).toBe('1 workout, 1 set, 2026-12-01 to 2026-12-01');
  });

  it('rejects junk with a reason', () => {
    expect(() => validateSave(null)).toThrow(/not an object/);
    expect(() => validateSave({ v: 99 })).toThrow(/version/);
    const bad = JSON.parse(JSON.stringify(withSave([sess('2026-12-01', 0)])));
    bad.sessions[0].date = '12/01/2026';
    expect(() => validateSave(bad)).toThrow(/Session 0/);
    const bad2 = JSON.parse(JSON.stringify(withSave([sess('2026-12-01', 0, { sets: [{ ex: 'bench', lb: 'heavy', reps: 8, rir: null } as never] })])));
    expect(() => validateSave(bad2)).toThrow(/set 0/);
  });

  it('drops unknown extra fields', () => {
    const s = JSON.parse(JSON.stringify(withSave([]))) as Record<string, unknown>;
    s.evil = '<script>';
    expect('evil' in validateSave(s)).toBe(false);
  });
});

describe('presets', () => {
  it.each(['ul4', 'ppl6', 'hybrid5'])('a full week of %s reaches the low target for every muscle', (id) => {
    expect(shortMuscles(splitById(id)!, 0.5)).toEqual([]);
  });
  it('names the muscles a split leaves short', () => {
    expect(shortMuscles(splitById('bro5')!, 0.5)).toEqual(['quads', 'hamstrings', 'glutes', 'calves', 'abs']);
  });
});

describe('unfinished workouts', () => {
  it('keeps old ones that have sets, drops empty ones, leaves today alone', () => {
    const set = { ex: 'bench', lb: 135, reps: 8, rir: null };
    const s = withSave([
      sess('2026-12-22', 0, { done: false, sets: [set] }),
      sess('2026-12-23', 1, { done: false }),
      sess('2026-12-24', 1, { done: false, sets: [set] }),
    ]);
    expect(closeDrafts(s, (x) => x.date < '2026-12-24')).toBe(true);
    expect(s.sessions.map((x) => [x.date, x.done])).toEqual([['2026-12-22', true], ['2026-12-24', false]]);
    expect(closeDrafts(s, (x) => x.date < '2026-12-24')).toBe(false);
  });
});
