import type { GoalsMap, LogEntry, Metric, Pillar } from '../types/models';
import {
  addDays,
  getAllDatesInYear,
  getDateRange,
  getLocalToday,
  getMonthIndexFromDate,
  getYearFromDate,
} from './dates';

export interface MetricDefinition {
  metric: Metric;
  pillar: Pillar;
  label: string;
  shortLabel: string;
  unit: string;
  unitSingular: string;
  valueType: 'integer' | 'decimal' | 'boolean';
  goalPeriod: 'yearly' | 'daily' | 'boolean';
  defaultGoal: number;
  quickAdds: number[];
  supportsNote: boolean;
  notePlaceholder?: string;
}

export const PILLAR_ORDER: Pillar[] = ['physical', 'mental', 'spiritual'];

export const PILLAR_META: Record<
  Pillar,
  {
    label: string;
    subtitle: string;
    accentHex: string;
    badgeClasses: string;
    barClasses: string;
    ringClasses: string;
    textClasses: string;
    softBgClasses: string;
  }
> = {
  physical: {
    label: 'Physical',
    subtitle: 'Strength & Endurance',
    accentHex: '#10b981',
    badgeClasses:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    barClasses: 'bg-emerald-500',
    ringClasses: 'focus:ring-emerald-500',
    textClasses: 'text-emerald-600 dark:text-emerald-400',
    softBgClasses: 'bg-emerald-500/10',
  },
  mental: {
    label: 'Mental',
    subtitle: 'Reading & Deep Learning',
    accentHex: '#6366f1',
    badgeClasses:
      'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/20',
    barClasses: 'bg-indigo-500',
    ringClasses: 'focus:ring-indigo-500',
    textClasses: 'text-indigo-600 dark:text-indigo-400',
    softBgClasses: 'bg-indigo-500/10',
  },
  spiritual: {
    label: 'Spiritual',
    subtitle: 'Study & Stillness',
    accentHex: '#f59e0b',
    badgeClasses:
      'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/20',
    barClasses: 'bg-amber-500',
    ringClasses: 'focus:ring-amber-500',
    textClasses: 'text-amber-600 dark:text-amber-400',
    softBgClasses: 'bg-amber-500/10',
  },
};

export const METRIC_ORDER: Metric[] = [
  'pushups',
  'miles_ran',
  'books_read',
  'papers_read',
  'scripture_study',
  'reflection_meditation',
];

export const METRIC_META: Record<Metric, MetricDefinition> = {
  pushups: {
    metric: 'pushups',
    pillar: 'physical',
    label: 'Pushups',
    shortLabel: 'Pushups',
    unit: 'reps',
    unitSingular: 'rep',
    valueType: 'integer',
    goalPeriod: 'yearly',
    defaultGoal: 10000,
    quickAdds: [10, 20, 50],
    supportsNote: true,
    notePlaceholder: 'Optional note (e.g., morning set)',
  },
  miles_ran: {
    metric: 'miles_ran',
    pillar: 'physical',
    label: 'Miles Ran',
    shortLabel: 'Miles',
    unit: 'mi',
    unitSingular: 'mi',
    valueType: 'decimal',
    goalPeriod: 'yearly',
    defaultGoal: 500,
    quickAdds: [3.1, 5.0],
    supportsNote: true,
    notePlaceholder: 'Optional note (e.g., trail run)',
  },
  books_read: {
    metric: 'books_read',
    pillar: 'mental',
    label: 'Books Read',
    shortLabel: 'Books',
    unit: 'books',
    unitSingular: 'book',
    valueType: 'integer',
    goalPeriod: 'yearly',
    defaultGoal: 12,
    quickAdds: [1],
    supportsNote: true,
    notePlaceholder: 'Book title / notes (optional)',
  },
  papers_read: {
    metric: 'papers_read',
    pillar: 'mental',
    label: 'Papers Read',
    shortLabel: 'Papers',
    unit: 'papers',
    unitSingular: 'paper',
    valueType: 'integer',
    goalPeriod: 'yearly',
    defaultGoal: 24,
    quickAdds: [1],
    supportsNote: true,
    notePlaceholder: 'Paper title / notes (optional)',
  },
  scripture_study: {
    metric: 'scripture_study',
    pillar: 'spiritual',
    label: 'Scripture / Talk Study',
    shortLabel: 'Study',
    unit: 'min',
    unitSingular: 'min',
    valueType: 'integer',
    goalPeriod: 'daily',
    defaultGoal: 30,
    quickAdds: [15, 30, 45],
    supportsNote: true,
    notePlaceholder: 'Chapter or talk title (optional)',
  },
  reflection_meditation: {
    metric: 'reflection_meditation',
    pillar: 'spiritual',
    label: 'Reflection & Meditation',
    shortLabel: 'Meditation',
    unit: 'days',
    unitSingular: 'day',
    valueType: 'boolean',
    goalPeriod: 'boolean',
    defaultGoal: 1,
    quickAdds: [],
    supportsNote: true,
    notePlaceholder: 'Reflection note (optional)',
  },
};

export const YEARLY_GOAL_METRICS: Metric[] = [
  'pushups',
  'miles_ran',
  'books_read',
  'papers_read',
];

export const EDITABLE_GOAL_METRICS: Metric[] = [
  'pushups',
  'miles_ran',
  'books_read',
  'papers_read',
  'scripture_study',
];

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * Deterministic RFC-4122-shaped UUID per calendar date for daily boolean
 * Reflection & Meditation entries so toggling on two devices resolves cleanly via LWW.
 */
export function getReflectionEntryId(dateStr: string): string {
  const input = `pillars:reflection_meditation:${dateStr}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  let h3 = 0x85ebca6b;
  let h4 = 0xc2b2ae35;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
    h3 = Math.imul(h3 ^ (ch * 31), 0xc2b2ae35) >>> 0;
    h4 = Math.imul(h4 ^ (ch + i * 17), 0x27d4eb2f) >>> 0;
  }
  const hex =
    h1.toString(16).padStart(8, '0') +
    h2.toString(16).padStart(8, '0') +
    h3.toString(16).padStart(8, '0') +
    h4.toString(16).padStart(8, '0');
  // Set version 5 and RFC 4122 variant bits
  const part3 = '5' + hex.slice(13, 16);
  const variantNibble = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const part4 = variantNibble + hex.slice(17, 20);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${part3}-${part4}-${hex.slice(20, 32)}`;
}

export function roundDecimal(n: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function getEffectiveGoal(
  goals: GoalsMap,
  metric: Metric,
  year: number | string
): number {
  const yr = String(year);
  const custom = goals[metric]?.[yr]?.target;
  if (typeof custom === 'number' && Number.isFinite(custom) && custom > 0) {
    return custom;
  }
  return METRIC_META[metric].defaultGoal;
}

export function getActiveEntries(entries: LogEntry[]): LogEntry[] {
  return entries.filter((e) => !e.deleted);
}

export function getNumericSumForDate(
  entries: LogEntry[],
  metric: Metric,
  dateStr: string
): number {
  let sum = 0;
  for (const e of entries) {
    if (!e.deleted && e.metric === metric && e.date === dateStr && typeof e.value === 'number') {
      sum += e.value;
    }
  }
  return METRIC_META[metric].valueType === 'decimal' ? roundDecimal(sum, 2) : Math.round(sum);
}

export function getNumericSumForYear(
  entries: LogEntry[],
  metric: Metric,
  year: number
): number {
  const prefix = `${year}-`;
  let sum = 0;
  for (const e of entries) {
    if (!e.deleted && e.metric === metric && e.date.startsWith(prefix) && typeof e.value === 'number') {
      sum += e.value;
    }
  }
  return METRIC_META[metric].valueType === 'decimal' ? roundDecimal(sum, 2) : Math.round(sum);
}

export function getBooleanEntryForDate(
  entries: LogEntry[],
  metric: Metric,
  dateStr: string
): LogEntry | undefined {
  let latest: LogEntry | undefined;
  for (const e of entries) {
    if (!e.deleted && e.metric === metric && e.date === dateStr) {
      if (!latest || e.updatedAt > latest.updatedAt) {
        latest = e;
      }
    }
  }
  return latest;
}

export function isBooleanCompletedOnDate(
  entries: LogEntry[],
  metric: Metric,
  dateStr: string
): boolean {
  const entry = getBooleanEntryForDate(entries, metric, dateStr);
  return entry?.value === true;
}

export function getBooleanCompletedDates(
  entries: LogEntry[],
  metric: Metric
): Set<string> {
  const latestByDate = new Map<string, LogEntry>();
  for (const e of entries) {
    if (e.deleted || e.metric !== metric) continue;
    const prev = latestByDate.get(e.date);
    if (!prev || e.updatedAt > prev.updatedAt) {
      latestByDate.set(e.date, e);
    }
  }
  const completed = new Set<string>();
  for (const [date, entry] of latestByDate.entries()) {
    if (entry.value === true) completed.add(date);
  }
  return completed;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  completed30d: number;
  completionRate30d: number; // 0..100
  completedInYear: number;
}

/**
 * Computes current streak (forgiving: anchors at today if completed today,
 * otherwise yesterday so morning users don't see 0 before completing today),
 * longest all-time streak, and rolling 30-day completion rate.
 */
export function computeStreakStats(
  completedDates: Set<string>,
  todayStr: string = getLocalToday(),
  yearForCount?: number
): StreakStats {
  // Current streak
  let currentStreak = 0;
  let cursor = completedDates.has(todayStr) ? todayStr : addDays(todayStr, -1);
  while (completedDates.has(cursor)) {
    currentStreak++;
    cursor = addDays(cursor, -1);
  }

  // Longest streak across all dates
  const sorted = Array.from(completedDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const d of sorted) {
    if (prevDate && addDays(prevDate, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = d;
  }

  // Rolling 30-day window ending today (inclusive)
  const last30 = getDateRange(todayStr, 30);
  let completed30d = 0;
  for (const d of last30) {
    if (completedDates.has(d)) completed30d++;
  }
  const completionRate30d = Math.round((completed30d / 30) * 100);

  const targetYear = String(yearForCount ?? getYearFromDate(todayStr));
  let completedInYear = 0;
  for (const d of completedDates) {
    if (d.startsWith(`${targetYear}-`)) completedInYear++;
  }

  return {
    currentStreak,
    longestStreak,
    completed30d,
    completionRate30d,
    completedInYear,
  };
}

export function computeRollingAverage(
  entries: LogEntry[],
  metric: Metric,
  windowDays: number,
  todayStr: string = getLocalToday()
): number {
  const windowDates = new Set(getDateRange(todayStr, windowDays));
  let total = 0;
  for (const e of entries) {
    if (
      !e.deleted &&
      e.metric === metric &&
      typeof e.value === 'number' &&
      windowDates.has(e.date)
    ) {
      total += e.value;
    }
  }
  return roundDecimal(total / windowDays, 1);
}

export interface ScriptureStats {
  todayMinutes: number;
  avg7d: number;
  avg30d: number;
  targetHitDays30d: number;
  targetHitRate30d: number;
  currentStreak: number;
  longestStreak: number;
}

export function computeScriptureStats(
  entries: LogEntry[],
  dailyTarget: number,
  todayStr: string = getLocalToday()
): ScriptureStats {
  const totalsByDate = new Map<string, number>();
  for (const e of entries) {
    if (!e.deleted && e.metric === 'scripture_study' && typeof e.value === 'number') {
      totalsByDate.set(e.date, (totalsByDate.get(e.date) ?? 0) + e.value);
    }
  }

  const targetHitDates = new Set<string>();
  for (const [date, mins] of totalsByDate.entries()) {
    if (mins >= dailyTarget) targetHitDates.add(date);
  }

  const streak = computeStreakStats(targetHitDates, todayStr);
  return {
    todayMinutes: Math.round(totalsByDate.get(todayStr) ?? 0),
    avg7d: computeRollingAverage(entries, 'scripture_study', 7, todayStr),
    avg30d: computeRollingAverage(entries, 'scripture_study', 30, todayStr),
    targetHitDays30d: streak.completed30d,
    targetHitRate30d: streak.completionRate30d,
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
  };
}

export function computeMonthlyTotals(
  entries: LogEntry[],
  metric: Metric,
  year: number
): number[] {
  const months = new Array<number>(12).fill(0);
  const prefix = `${year}-`;

  if (METRIC_META[metric].valueType === 'boolean') {
    const completed = getBooleanCompletedDates(entries, metric);
    for (const d of completed) {
      if (d.startsWith(prefix)) {
        months[getMonthIndexFromDate(d)] += 1;
      }
    }
    return months;
  }

  for (const e of entries) {
    if (!e.deleted && e.metric === metric && e.date.startsWith(prefix) && typeof e.value === 'number') {
      months[getMonthIndexFromDate(e.date)] += e.value;
    }
  }

  if (METRIC_META[metric].valueType === 'decimal') {
    return months.map((v) => roundDecimal(v, 2));
  }
  return months.map((v) => Math.round(v));
}

export type HeatmapFilter =
  | { type: 'all' }
  | { type: 'pillar'; pillar: Pillar }
  | { type: 'metric'; metric: Metric };

export interface HeatmapDayCell {
  date: string;
  level: 0 | 1 | 2 | 3 | 4;
  summary: string;
  score: number;
}

export function computeDailyHeatmap(
  entries: LogEntry[],
  year: number,
  filter: HeatmapFilter,
  goals: GoalsMap
): Map<string, HeatmapDayCell> {
  const dates = getAllDatesInYear(year);
  const prefix = `${year}-`;
  const byDate = new Map<string, LogEntry[]>();

  // For boolean reflection entries, deduplicate to latest per date
  const latestReflection = new Map<string, LogEntry>();

  for (const e of entries) {
    if (e.deleted || !e.date.startsWith(prefix)) continue;
    if (filter.type === 'pillar' && e.pillar !== filter.pillar) continue;
    if (filter.type === 'metric' && e.metric !== filter.metric) continue;

    if (e.metric === 'reflection_meditation') {
      const prev = latestReflection.get(e.date);
      if (!prev || e.updatedAt > prev.updatedAt) {
        latestReflection.set(e.date, e);
      }
      continue;
    }

    const list = byDate.get(e.date) ?? [];
    list.push(e);
    byDate.set(e.date, list);
  }

  for (const [date, refEntry] of latestReflection.entries()) {
    if (refEntry.value === true) {
      const list = byDate.get(date) ?? [];
      list.push(refEntry);
      byDate.set(date, list);
    }
  }

  const scriptureGoal = getEffectiveGoal(goals, 'scripture_study', year);
  const result = new Map<string, HeatmapDayCell>();

  for (const date of dates) {
    const dayEntries = byDate.get(date) ?? [];
    if (dayEntries.length === 0) {
      result.set(date, { date, level: 0, summary: 'No activity', score: 0 });
      continue;
    }

    if (filter.type === 'metric') {
      const m = filter.metric;
      const meta = METRIC_META[m];
      if (meta.valueType === 'boolean') {
        result.set(date, {
          date,
          level: 4,
          summary: `${meta.label}: Completed`,
          score: 1,
        });
        continue;
      }

      const sum = roundDecimal(
        dayEntries.reduce((acc, e) => acc + (typeof e.value === 'number' ? e.value : 0), 0),
        2
      );
      let ratio = 0;
      if (m === 'scripture_study') {
        ratio = sum / scriptureGoal;
      } else if (m === 'pushups') {
        ratio = sum / Math.max(1, getEffectiveGoal(goals, 'pushups', year) / 365);
      } else if (m === 'miles_ran') {
        ratio = sum / Math.max(0.5, getEffectiveGoal(goals, 'miles_ran', year) / 180);
      } else {
        ratio = sum; // Books/Papers: 1 item = strong day
      }
      const level: 1 | 2 | 3 | 4 =
        ratio >= 1.25 ? 4 : ratio >= 0.85 ? 3 : ratio >= 0.4 ? 2 : 1;
      result.set(date, {
        date,
        level,
        summary: `${meta.label}: ${formatMetricValue(m, sum)}`,
        score: sum,
      });
      continue;
    }

    // All pillars or single pillar: intensity based on distinct metrics logged & pillars hit
    const distinctMetrics = new Set(dayEntries.map((e) => e.metric));
    const distinctPillars = new Set(dayEntries.map((e) => e.pillar));

    const parts: string[] = [];
    for (const m of METRIC_ORDER) {
      const matching = dayEntries.filter((e) => e.metric === m);
      if (matching.length === 0) continue;
      if (METRIC_META[m].valueType === 'boolean') {
        parts.push('Meditation ✓');
      } else {
        const sum = roundDecimal(
          matching.reduce((acc, e) => acc + (typeof e.value === 'number' ? e.value : 0), 0),
          2
        );
        parts.push(`${METRIC_META[m].shortLabel}: ${formatMetricValue(m, sum)}`);
      }
    }

    let level: 1 | 2 | 3 | 4 = 1;
    if (filter.type === 'all') {
      if (distinctPillars.size >= 3 || distinctMetrics.size >= 4) level = 4;
      else if (distinctPillars.size === 2 || distinctMetrics.size === 3) level = 3;
      else if (distinctMetrics.size === 2) level = 2;
      else level = 1;
    } else {
      level = distinctMetrics.size >= 2 ? 4 : dayEntries.length >= 2 ? 3 : 2;
    }

    result.set(date, {
      date,
      level,
      summary: parts.join(' · '),
      score: distinctMetrics.size,
    });
  }

  return result;
}

export function formatNumber(n: number, decimals?: number): string {
  if (typeof decimals === 'number') {
    return n.toLocaleString(undefined, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function formatMetricValue(metric: Metric, value: number | boolean): string {
  const meta = METRIC_META[metric];
  if (meta.valueType === 'boolean') {
    return value ? 'Completed' : 'Not completed';
  }
  const num = typeof value === 'number' ? value : 0;
  if (meta.valueType === 'decimal') {
    return `${formatNumber(roundDecimal(num, 2))} ${meta.unit}`;
  }
  const unit = num === 1 ? meta.unitSingular : meta.unit;
  return `${formatNumber(Math.round(num))} ${unit}`;
}

export function getAvailableYears(
  entries: LogEntry[],
  goals: GoalsMap,
  currentYear: number
): number[] {
  const years = new Set<number>([currentYear]);
  for (const e of entries) {
    if (!e.deleted) {
      const y = getYearFromDate(e.date);
      if (Number.isFinite(y) && y >= 2000 && y <= 2100) years.add(y);
    }
  }
  for (const metricMap of Object.values(goals)) {
    if (!metricMap) continue;
    for (const yStr of Object.keys(metricMap)) {
      const y = Number(yStr);
      if (Number.isFinite(y) && y >= 2000 && y <= 2100) years.add(y);
    }
  }
  return Array.from(years).sort((a, b) => b - a);
}
