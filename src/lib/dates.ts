const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Formats a Date object as YYYY-MM-DD using the device's local timezone.
 * Never uses toISOString().slice(0, 10) to avoid UTC off-by-one bugs.
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function getLocalToday(now: Date = new Date()): string {
  return formatLocalDate(now);
}

export function isValidDateString(dateStr: string): boolean {
  const m = DATE_RE.exec(dateStr);
  if (!m) return false;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

/**
 * Parses YYYY-MM-DD at local noon (12:00) so DST transitions (23h / 25h days)
 * never shift the calendar date by a day.
 */
export function parseLocalDate(dateStr: string): Date {
  const m = DATE_RE.exec(dateStr);
  if (!m) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0, 0);
}

export function addDays(dateStr: string, delta: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + delta);
  return formatLocalDate(d);
}

export function diffDays(fromStr: string, toStr: string): number {
  const a = parseLocalDate(fromStr);
  const b = parseLocalDate(toStr);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function getDayOfYear(dateStr: string): number {
  const d = parseLocalDate(dateStr);
  const startUtc = Date.UTC(d.getFullYear(), 0, 1);
  const curUtc = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.floor((curUtc - startUtc) / 86_400_000) + 1;
}

/**
 * Returns the expected completion fraction (0..1) through the specified year
 * relative to the local today date.
 */
export function getYearPaceFraction(
  year: number,
  todayStr: string = getLocalToday()
): number {
  const todayYear = Number(todayStr.slice(0, 4));
  if (year < todayYear) return 1;
  if (year > todayYear) return 0;
  return getDayOfYear(todayStr) / getDaysInYear(year);
}

/**
 * Returns `lengthDays` consecutive YYYY-MM-DD strings ending at `endDateStr` (inclusive).
 */
export function getDateRange(endDateStr: string, lengthDays: number): string[] {
  const result: string[] = [];
  for (let i = lengthDays - 1; i >= 0; i--) {
    result.push(addDays(endDateStr, -i));
  }
  return result;
}

export function getYearFromDate(dateStr: string): number {
  return Number(dateStr.slice(0, 4));
}

export function getMonthIndexFromDate(dateStr: string): number {
  return Number(dateStr.slice(5, 7)) - 1;
}

export function getAllDatesInYear(year: number): string[] {
  const days = getDaysInYear(year);
  const start = `${year}-01-01`;
  const dates: string[] = [];
  for (let i = 0; i < days; i++) {
    dates.push(addDays(start, i));
  }
  return dates;
}

export function formatDisplayDate(
  dateStr: string,
  todayStr: string = getLocalToday()
): { primary: string; secondary: string; isToday: boolean } {
  const d = parseLocalDate(dateStr);
  const formatted = d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: dateStr.slice(0, 4) !== todayStr.slice(0, 4) ? 'numeric' : undefined,
  });

  const delta = diffDays(todayStr, dateStr);
  if (delta === 0) {
    return { primary: 'Today', secondary: formatted, isToday: true };
  }
  if (delta === -1) {
    return { primary: 'Yesterday', secondary: formatted, isToday: false };
  }
  if (delta === 1) {
    return { primary: 'Tomorrow', secondary: formatted, isToday: false };
  }
  return {
    primary: d.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
    }),
    secondary: dateStr,
    isToday: false,
  };
}

export function formatShortTimestamp(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Never';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
