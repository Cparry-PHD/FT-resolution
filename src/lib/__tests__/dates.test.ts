import { describe, expect, it } from 'vitest';
import {
  addDays,
  diffDays,
  formatLocalDate,
  getDateRange,
  getDayOfYear,
  getDaysInYear,
  getYearPaceFraction,
  isLeapYear,
  isValidDateString,
} from '../dates';

describe('dates utilities (timezone & DST safe)', () => {
  it('formats local date components without UTC drift', () => {
    // 11:30 PM local time on Dec 31 — in US timezones UTC is already Jan 1 next year!
    const lateNight = new Date(2026, 11, 31, 23, 30, 0);
    expect(formatLocalDate(lateNight)).toBe('2026-12-31');
  });

  it('adds and subtracts days accurately across DST transitions and leap years', () => {
    // US Spring forward & Fall back
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(addDays('2026-11-02', -1)).toBe('2026-11-01');
    // Leap year Feb 29
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
  });

  it('computes calendar day differences, day of year, and yearly pace fraction', () => {
    expect(diffDays('2026-01-01', '2026-01-10')).toBe(9);
    expect(getDayOfYear('2026-01-01')).toBe(1);
    expect(getDayOfYear('2026-12-31')).toBe(365);
    expect(getDayOfYear('2024-12-31')).toBe(366);
    expect(getDaysInYear(2024)).toBe(366);
    expect(getDaysInYear(2026)).toBe(365);

    expect(getYearPaceFraction(2025, '2026-06-15')).toBe(1);
    expect(getYearPaceFraction(2027, '2026-06-15')).toBe(0);
    expect(getYearPaceFraction(2026, '2026-01-01')).toBeCloseTo(1 / 365, 6);
  });

  it('builds inclusive rolling date ranges', () => {
    const range = getDateRange('2026-12-16', 7);
    expect(range).toHaveLength(7);
    expect(range[0]).toBe('2026-12-10');
    expect(range[6]).toBe('2026-12-16');
  });

  it('validates YYYY-MM-DD strings strictly', () => {
    expect(isValidDateString('2026-12-16')).toBe(true);
    expect(isValidDateString('2024-02-29')).toBe(true);
    expect(isValidDateString('2026-02-29')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
  });
});
