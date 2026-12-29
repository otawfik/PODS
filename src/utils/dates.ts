// Small date helpers for the Campus Paper "newspaper" labels.

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** "Tonight", "Today", "Tomorrow", "Wed", or "Dec 12". */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  const days = Math.round((startOfDay(d) - startOfDay(now)) / 86_400_000);
  if (days === 0) return d.getHours() >= 17 ? 'Tonight' : 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1 && days < 7) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/** { time: "7:00", period: "PM" } — period is empty on 24-hour locales. */
export function timeParts(iso: string): { time: string; period: string } {
  const s = new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const m = s.match(/^(.*?)\s*([AaPp]\.?\s?[Mm]\.?)$/);
  return m ? { time: m[1], period: m[2].replace(/\./g, '').replace(/\s/g, '').toUpperCase() } : { time: s, period: '' };
}

/** "TUE · DEC 8" for the masthead. */
export function mastheadDate(now: Date = new Date()): string {
  const wd = now.toLocaleDateString([], { weekday: 'short' });
  const md = now.toLocaleDateString([], { month: 'short', day: 'numeric' });
  return `${wd} · ${md}`.toUpperCase();
}

/** "10 days" (from 48 hours up), "2h 10m", "35m", or "Expired". */
export function countdown(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const h = Math.floor(diff / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  if (h >= 48) return `${Math.floor(h / 24)} days`;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
