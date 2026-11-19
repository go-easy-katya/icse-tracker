const MS_PER_DAY = 86_400_000;

function parseUtcDate(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Subtracts `days` from a 'YYYY-MM-DD' date string using UTC-safe arithmetic.
 * Never relies on browser local timezone or new Date() for "today".
 */
export function subtractDays(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcMs = Date.UTC(year, month - 1, day - days);
  const d = new Date(utcMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const da = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${da}`;
}

/**
 * Returns yesterday's 'YYYY-MM-DD' date string from the database's `today` string.
 */
export function getYesterday(todayStr: string): string {
  return subtractDays(todayStr, 1);
}

/**
 * Returns whole days from `a` to `b` (`b - a`) using UTC-safe arithmetic.
 * Positive when `b` is after `a`, 0 when equal, negative when `b` is before `a`.
 */
export function daysBetween(a: string, b: string): number {
  const msA = parseUtcDate(a);
  const msB = parseUtcDate(b);
  return Math.round((msB - msA) / MS_PER_DAY);
}

/**
 * Returns the Monday ('YYYY-MM-DD') of the Monday-start week containing `dateString`.
 */
export function mondayOf(dateString: string): string {
  const ms = parseUtcDate(dateString);
  const d = new Date(ms);
  const utcDay = d.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const offsetFromMonday = (utcDay + 6) % 7;
  return subtractDays(dateString, offsetFromMonday);
}

/**
 * Formats a 'YYYY-MM-DD' string into a short readable label like "Thu, 19 Nov"
 * using UTC so the calendar day never shifts across timezones.
 */
export function formatShortDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

/**
 * Formats an SQL time string like "10:15:00" or "10:15" into "10:15".
 */
export function formatExamTime(timeStr: string | null): string {
  if (!timeStr) return '10:15';
  const parts = timeStr.split(':');
  if (parts.length >= 2) {
    return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
  }
  return timeStr;
}

/**
 * Formats an ISO timestamp in India Standard Time (Asia/Kolkata).
 */
export function formatIndiaTime(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return (
    d.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }) + ' IST'
  );
}