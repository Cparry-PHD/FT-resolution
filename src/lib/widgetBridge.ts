import type { GoalsMap, LogEntry } from '../types/models';
import { getYearFromDate, getYearPaceFraction } from './dates';
import {
  computeStreakStats,
  formatNumber,
  getBooleanCompletedDates,
  getEffectiveGoal,
  getNumericSumForDate,
  getNumericSumForYear,
  isBooleanCompletedOnDate,
} from './metrics';

export interface WidgetSnapshot {
  year: number;
  pacePct: number;
  physical: {
    pushupsLabel: string;
    pushupsPct: number;
    milesLabel: string;
    milesPct: number;
  };
  mental: {
    booksLabel: string;
    booksPct: number;
    papersLabel: string;
    papersPct: number;
  };
  spiritual: {
    studyLabel: string;
    studyPct: number;
    meditationLabel: string;
    meditationPct: number;
  };
  updatedAt: string;
}

function clampPct(actual: number, goal: number): number {
  if (!Number.isFinite(goal) || goal <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((actual / goal) * 100)));
}

export function buildWidgetSnapshot(
  entries: LogEntry[],
  goals: GoalsMap,
  today: string
): WidgetSnapshot {
  const year = getYearFromDate(today);
  const pacePct = Math.round(getYearPaceFraction(year, today) * 100);

  const pushupsActual = getNumericSumForYear(entries, 'pushups', year);
  const pushupsGoal = getEffectiveGoal(goals, 'pushups', year);

  const milesActual = getNumericSumForYear(entries, 'miles_ran', year);
  const milesGoal = getEffectiveGoal(goals, 'miles_ran', year);

  const booksActual = getNumericSumForYear(entries, 'books_read', year);
  const booksGoal = getEffectiveGoal(goals, 'books_read', year);

  const papersActual = getNumericSumForYear(entries, 'papers_read', year);
  const papersGoal = getEffectiveGoal(goals, 'papers_read', year);

  const studyToday = getNumericSumForDate(entries, 'scripture_study', today);
  const studyGoal = getEffectiveGoal(goals, 'scripture_study', year);

  const medDoneToday = isBooleanCompletedOnDate(
    entries,
    'reflection_meditation',
    today
  );
  const medStats = computeStreakStats(
    getBooleanCompletedDates(entries, 'reflection_meditation'),
    today,
    year
  );

  return {
    year,
    pacePct,
    physical: {
      pushupsLabel: `${formatNumber(pushupsActual)} / ${formatNumber(pushupsGoal)}`,
      pushupsPct: clampPct(pushupsActual, pushupsGoal),
      milesLabel: `${formatNumber(milesActual)} / ${formatNumber(milesGoal)} mi`,
      milesPct: clampPct(milesActual, milesGoal),
    },
    mental: {
      booksLabel: `${formatNumber(booksActual)} / ${formatNumber(booksGoal)}`,
      booksPct: clampPct(booksActual, booksGoal),
      papersLabel: `${formatNumber(papersActual)} / ${formatNumber(papersGoal)}`,
      papersPct: clampPct(papersActual, papersGoal),
    },
    spiritual: {
      studyLabel: `${studyToday} / ${studyGoal} min`,
      studyPct: clampPct(studyToday, studyGoal),
      meditationLabel: `${medDoneToday ? 'Done · ' : ''}${medStats.completionRate30d}% (${medStats.currentStreak}d)`,
      meditationPct: Math.max(0, Math.min(100, medStats.completionRate30d)),
    },
    updatedAt: today,
  };
}

interface CapacitorWidgetGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    PillarsWidget?: {
      updateWidget: (opts: { payload: string }) => Promise<void>;
    };
  };
}

/**
 * Pushes the latest goal progress snapshot to the native Android Homescreen Widget
 * when running inside the Capacitor APK. Safe no-op on web / iOS Safari PWA.
 */
export function syncNativeHomeWidget(
  entries: LogEntry[],
  goals: GoalsMap,
  today: string
): void {
  const cap = (
    globalThis as unknown as { Capacitor?: CapacitorWidgetGlobal }
  ).Capacitor;
  const plugin = cap?.Plugins?.PillarsWidget;
  if (!cap?.isNativePlatform?.() || !plugin) return;

  const snapshot = buildWidgetSnapshot(entries, goals, today);
  void plugin.updateWidget({ payload: JSON.stringify(snapshot) }).catch(() => {
    // Ignore native bridge errors so logging/sync never fails
  });
}
