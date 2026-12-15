// Local calendar dates as YYYY-MM-DD strings. No time zones, no times.

const pad = (n: number) => String(n).padStart(2, '0');

export const toISO = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromISO = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (s: string, n: number): string => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

/** Monday = 0 ... Sunday = 6 */
export const weekday = (s: string): number => (fromISO(s).getDay() + 6) % 7;

export const weekStart = (s: string): string => addDays(s, -weekday(s));

export const daysBetween = (a: string, b: string): number =>
  Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000);
