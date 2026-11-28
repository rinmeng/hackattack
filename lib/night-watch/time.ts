// Local-time helpers. Slots use the server's local time zone, the same zone the SQL
// aggregate functions receive as p_tz.

export function serverTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** 0 = Sunday 00:00 local, 167 = Saturday 23:00 local. */
export function hourOfWeek(ms: number): number {
  const d = new Date(ms);
  return d.getDay() * 24 + d.getHours();
}

export function minuteOfDay(ms: number): number {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}

export function dayOfWeek(ms: number): number {
  return new Date(ms).getDay();
}

/** Local date key (YYYY-MM-DD) for a night reading, or null outside 00:00–endHour. */
export function nightKey(ms: number, endHour: number): string | null {
  const d = new Date(ms);
  if (d.getHours() >= endHour) return null;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function slotLabel(how: number): string {
  const day = DAY_LABELS[Math.floor(how / 24) % 7];
  return `${day} ${String(how % 24).padStart(2, '0')}:00`;
}

export function toIso(ms: number): string {
  return new Date(ms).toISOString();
}
