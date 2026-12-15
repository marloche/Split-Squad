import type { Save } from './save.ts';
import { addDays, daysBetween, weekStart } from './dates.ts';

/**
 * Sessions done out of sessions planned over the last 28 days (today included),
 * counting only days since the active split started. Several sessions on one date count once.
 */
export function adherence(save: Save, perWeek: number, today: string): { done: number; planned: number; pct: number } {
  if (!save.active) return { done: 0, planned: 0, pct: 0 };
  const from = [addDays(today, -27), save.active.start].sort()[1];
  const days = daysBetween(from, today) + 1;
  if (days <= 0) return { done: 0, planned: 0, pct: 0 };
  const dates = new Set(save.sessions.filter((s) => s.done && s.date >= from && s.date <= today).map((s) => s.date));
  const planned = Math.max(1, Math.round((perWeek * days) / 7));
  return { done: dates.size, planned, pct: Math.min(1, dates.size / planned) };
}

/**
 * Full weeks in a row (Monday start) that met `perWeek`. The current week counts once it is met,
 * and doesn't break the streak while it is still in progress.
 */
export function weekStreak(save: Save, perWeek: number, today: string): number {
  const count = (ws: string) => {
    const end = addDays(ws, 7);
    return new Set(save.sessions.filter((s) => s.done && s.date >= ws && s.date < end).map((s) => s.date)).size;
  };
  let ws = weekStart(today);
  let streak = count(ws) >= perWeek ? 1 : 0;
  for (let i = 0; i < 520; i++) {
    ws = addDays(ws, -7);
    if (count(ws) >= perWeek) streak++;
    else break;
  }
  return streak;
}
