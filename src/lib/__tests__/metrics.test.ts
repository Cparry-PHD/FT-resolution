import { describe, expect, it } from 'vitest';
import type { LogEntry } from '../../types/models';
import {
  computeMonthlyTotals,
  computeScriptureStats,
  computeStreakStats,
  getNumericSumForDate,
  getReflectionEntryId,
} from '../metrics';

function makeEntry(partial: Partial<LogEntry> & Pick<LogEntry, 'date' | 'metric' | 'value'>): LogEntry {
  const pillarMap = {
    pushups: 'physical',
    miles_ran: 'physical',
    books_read: 'mental',
    papers_read: 'mental',
    scripture_study: 'spiritual',
    reflection_meditation: 'spiritual',
  } as const;

  return {
    id: partial.id ?? Math.random().toString(36).slice(2),
    date: partial.date,
    pillar: partial.pillar ?? pillarMap[partial.metric],
    metric: partial.metric,
    value: partial.value,
    note: partial.note,
    updatedAt: partial.updatedAt ?? '2026-12-16T12:00:00.000Z',
    deleted: partial.deleted ?? false,
  };
}

describe('metrics aggregations, streaks, and rounding', () => {
  it('avoids floating point drift when summing miles ran', () => {
    const entries = [
      makeEntry({ date: '2026-12-16', metric: 'miles_ran', value: 3.1 }),
      makeEntry({ date: '2026-12-16', metric: 'miles_ran', value: 3.1 }),
      makeEntry({ date: '2026-12-16', metric: 'miles_ran', value: 3.1 }),
      makeEntry({
        date: '2026-12-16',
        metric: 'miles_ran',
        value: 5.0,
        deleted: true,
      }),
    ];
    expect(getNumericSumForDate(entries, 'miles_ran', '2026-12-16')).toBe(9.3);
  });

  it('computes forgiving current streak, longest streak, and 30-day rate', () => {
    // Completed yesterday and 2 days prior, NOT yet today -> current streak is still 3
    const completed = new Set([
      '2026-12-15',
      '2026-12-14',
      '2026-12-13',
      // Older 5-day streak
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
    ]);
    const stats = computeStreakStats(completed, '2026-12-16', 2026);
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(5);
    expect(stats.completed30d).toBe(3);
    expect(stats.completionRate30d).toBe(10); // 3/30 = 10%
    expect(stats.completedInYear).toBe(8);

    // If neither today nor yesterday completed -> current streak is 0
    const broken = new Set(['2026-12-14', '2026-12-13']);
    expect(computeStreakStats(broken, '2026-12-16', 2026).currentStreak).toBe(0);
  });

  it('computes 7-day and 30-day rolling averages and target streaks for scripture study', () => {
    const entries: LogEntry[] = [
      makeEntry({ date: '2026-12-16', metric: 'scripture_study', value: 30 }),
      makeEntry({ date: '2026-12-15', metric: 'scripture_study', value: 45 }),
      makeEntry({ date: '2026-12-14', metric: 'scripture_study', value: 15 }),
      makeEntry({ date: '2026-12-14', metric: 'scripture_study', value: 15 }),
    ];
    const stats = computeScriptureStats(entries, 30, '2026-12-16');
    expect(stats.todayMinutes).toBe(30);
    // Total 105 mins across 7 days = 15.0 min/day
    expect(stats.avg7d).toBe(15);
    // Total 105 mins across 30 days = 3.5 min/day
    expect(stats.avg30d).toBe(3.5);
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
  });

  it('computes monthly totals for both numeric and boolean metrics', () => {
    const entries: LogEntry[] = [
      makeEntry({ date: '2026-01-10', metric: 'pushups', value: 50 }),
      makeEntry({ date: '2026-01-20', metric: 'pushups', value: 25 }),
      makeEntry({ date: '2026-12-16', metric: 'pushups', value: 100 }),
      makeEntry({
        date: '2026-12-16',
        metric: 'reflection_meditation',
        value: true,
      }),
      makeEntry({
        date: '2026-12-15',
        metric: 'reflection_meditation',
        value: true,
      }),
    ];
    const pushupMonths = computeMonthlyTotals(entries, 'pushups', 2026);
    expect(pushupMonths[0]).toBe(75);
    expect(pushupMonths[11]).toBe(100);

    const medMonths = computeMonthlyTotals(entries, 'reflection_meditation', 2026);
    expect(medMonths[11]).toBe(2);
  });

  it('generates deterministic UUID-shaped IDs per date for reflection_meditation', () => {
    const idA = getReflectionEntryId('2026-12-16');
    const idB = getReflectionEntryId('2026-12-16');
    const idC = getReflectionEntryId('2026-12-15');
    expect(idA).toBe(idB);
    expect(idA).not.toBe(idC);
    expect(idA).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    );
  });
});
