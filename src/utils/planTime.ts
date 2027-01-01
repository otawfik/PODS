const HALF_HOUR = 30 * 60_000;
const HOUR = 2 * HALF_HOUR;

/** Where a new plan starts out: the first half hour that's at least an hour away. */
export const defaultStart = (now: Date = new Date()): Date =>
  new Date(Math.ceil((now.getTime() + HOUR) / HALF_HOUR) * HALF_HOUR);

export const addHours = (date: Date, hours: number): Date => new Date(date.getTime() + hours * HOUR);

export const timeLabel = (date: Date): string =>
  date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
