import { useMemo, useState } from 'react';
import { Flame, Sparkles, Target, TrendingUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getDayOfYear,
  getDaysInYear,
  getYearFromDate,
  getYearPaceFraction,
} from '../lib/dates';
import {
  computeDailyHeatmap,
  computeMonthlyTotals,
  computeScriptureStats,
  computeStreakStats,
  formatMetricValue,
  formatNumber,
  getAvailableYears,
  getBooleanCompletedDates,
  getEffectiveGoal,
  getNumericSumForYear,
  type HeatmapFilter,
  METRIC_META,
  METRIC_ORDER,
  PILLAR_META,
  roundDecimal,
  YEARLY_GOAL_METRICS,
} from '../lib/metrics';
import type { Metric, Pillar } from '../types/models';
import { MonthlyBarChart } from '../components/MonthlyBarChart';
import { ActivityHeatmap } from '../components/ActivityHeatmap';

export function ProgressView() {
  const { entries, goals, today } = useApp();
  const currentYear = getYearFromDate(today);
  const availableYears = useMemo(
    () => getAvailableYears(entries, goals, currentYear),
    [entries, goals, currentYear]
  );

  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [chartMetric, setChartMetric] = useState<Metric>('pushups');
  const [heatmapScope, setHeatmapScope] = useState<string>('all');

  const paceFraction = getYearPaceFraction(selectedYear, today);
  const pacePercent = Math.round(paceFraction * 1000) / 10;

  const scriptureDailyGoal = getEffectiveGoal(
    goals,
    'scripture_study',
    selectedYear
  );

  const scriptureStats = useMemo(
    () => computeScriptureStats(entries, scriptureDailyGoal, today),
    [entries, scriptureDailyGoal, today]
  );

  const reflectionStats = useMemo(() => {
    const dates = getBooleanCompletedDates(entries, 'reflection_meditation');
    return computeStreakStats(dates, today, selectedYear);
  }, [entries, today, selectedYear]);

  const monthlyTotals = useMemo(
    () => computeMonthlyTotals(entries, chartMetric, selectedYear),
    [entries, chartMetric, selectedYear]
  );

  const monthlyTarget = useMemo(() => {
    const meta = METRIC_META[chartMetric];
    if (meta.goalPeriod === 'yearly') {
      return getEffectiveGoal(goals, chartMetric, selectedYear) / 12;
    }
    if (meta.goalPeriod === 'daily') {
      return getEffectiveGoal(goals, chartMetric, selectedYear) * 30;
    }
    return 30; // ~30 days/month for daily meditation
  }, [chartMetric, goals, selectedYear]);

  const heatmapFilter: HeatmapFilter = useMemo(() => {
    if (heatmapScope === 'all') return { type: 'all' };
    if (
      heatmapScope === 'physical' ||
      heatmapScope === 'mental' ||
      heatmapScope === 'spiritual'
    ) {
      return { type: 'pillar', pillar: heatmapScope as Pillar };
    }
    return { type: 'metric', metric: heatmapScope as Metric };
  }, [heatmapScope]);

  const heatmapMap = useMemo(
    () => computeDailyHeatmap(entries, selectedYear, heatmapFilter, goals),
    [entries, selectedYear, heatmapFilter, goals]
  );

  const dayOfYearLabel =
    selectedYear === currentYear
      ? `Day ${getDayOfYear(today)} of ${getDaysInYear(selectedYear)} (${pacePercent.toFixed(1)}% of year)`
      : selectedYear < currentYear
        ? `Completed year (${getDaysInYear(selectedYear)} days)`
        : `Upcoming year`;

  return (
    <div className="space-y-6">
      {/* Header + Year selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">
            Progress Dashboard
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {dayOfYearLabel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="progress-year-select"
            className="text-xs font-medium text-slate-500 dark:text-slate-400"
          >
            Year
          </label>
          <select
            id="progress-year-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold tabular-nums shadow-2xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Yearly Goal Progress Bars with Pace Marker */}
      <section aria-label="Yearly goals">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <Target className="h-4 w-4" />
            Yearly Goals & Pace
          </h2>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-block h-3 w-0.5 rounded-full bg-slate-900 dark:bg-white" />
            <span>Today&apos;s pace ({pacePercent.toFixed(0)}%)</span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {YEARLY_GOAL_METRICS.map((metric) => {
            const meta = METRIC_META[metric];
            const pMeta = PILLAR_META[meta.pillar];
            const actual = getNumericSumForYear(entries, metric, selectedYear);
            const target = getEffectiveGoal(goals, metric, selectedYear);
            const pct = target > 0 ? (actual / target) * 100 : 0;
            const expected = target * paceFraction;
            const delta =
              meta.valueType === 'decimal'
                ? roundDecimal(actual - expected, 1)
                : Math.round(actual - expected);
            const ahead = delta >= 0;

            return (
              <div
                key={metric}
                className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${pMeta.badgeClasses}`}
                    >
                      {pMeta.label}
                    </span>
                    <h3 className="mt-1.5 text-base font-bold">{meta.label}</h3>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold tabular-nums">
                      {formatNumber(actual)}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                        {' '}
                        / {formatNumber(target)} {meta.unit}
                      </span>
                    </div>
                    <div
                      className={`text-xs font-semibold tabular-nums ${
                        ahead
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {ahead ? '+' : ''}
                      {formatNumber(Math.abs(delta))} {meta.unit}{' '}
                      {ahead ? 'ahead of' : 'behind'} pace
                    </div>
                  </div>
                </div>

                {/* Bar + Pace Marker */}
                <div className="relative mt-4">
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${pMeta.barClasses}`}
                      style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                    />
                  </div>
                  {/* Pace Marker Tick */}
                  <div
                    title={`Expected by today: ${formatNumber(
                      meta.valueType === 'decimal'
                        ? roundDecimal(expected, 1)
                        : Math.round(expected)
                    )} ${meta.unit}`}
                    style={{
                      left: `calc(${Math.min(100, Math.max(0, pacePercent))}% - 1px)`,
                    }}
                    className="pointer-events-none absolute -top-1 bottom-0 flex flex-col items-center"
                  >
                    <div className="h-5 w-[2.5px] rounded-full bg-slate-900 shadow-xs ring-2 ring-white dark:bg-white dark:ring-slate-900" />
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="tabular-nums font-medium">
                    {pct.toFixed(1)}% complete
                  </span>
                  <span className="tabular-nums">
                    Expected:{' '}
                    {formatNumber(
                      meta.valueType === 'decimal'
                        ? roundDecimal(expected, 1)
                        : Math.round(expected)
                    )}{' '}
                    {meta.unit}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Spiritual Consistency & Streaks */}
      <section aria-label="Spiritual consistency">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Sparkles className="h-4 w-4 text-amber-500" />
          Spiritual Streaks & Rolling Averages
        </h2>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Scripture / Conference Study */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  Scripture / Talk Study
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily target: {scriptureDailyGoal} min/day
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-1 text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                {scriptureStats.currentStreak}d streak
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {scriptureStats.avg7d}
                  <span className="text-xs font-normal text-slate-500">m</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  7-day avg
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {scriptureStats.avg30d}
                  <span className="text-xs font-normal text-slate-500">m</span>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  30-day avg
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {scriptureStats.targetHitRate30d}%
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  30d goal hit
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {scriptureStats.longestStreak}d
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Best streak
                </div>
              </div>
            </div>
          </div>

          {/* Reflection & Meditation */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  Reflection & Meditation
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily mindfulness practice
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/12 px-2.5 py-1 text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300">
                <Flame className="h-3.5 w-3.5" />
                {reflectionStats.currentStreak}d streak
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  {reflectionStats.currentStreak}d
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Current streak
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {reflectionStats.longestStreak}d
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Longest streak
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {reflectionStats.completionRate30d}%
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  30d rate ({reflectionStats.completed30d}/30)
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-950/60">
                <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {reflectionStats.completedInYear}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Days in {selectedYear}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Per-Metric Monthly Bar Chart */}
      <section
        aria-label="Monthly breakdown"
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold">
              <TrendingUp className="h-4.5 w-4.5 text-indigo-500" />
              Monthly Breakdown
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compare monthly volume across all six metrics
            </p>
          </div>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {METRIC_ORDER.map((m) => {
            const meta = METRIC_META[m];
            const active = chartMetric === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => setChartMetric(m)}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {meta.shortLabel}
              </button>
            );
          })}
        </div>

        <MonthlyBarChart
          metric={chartMetric}
          year={selectedYear}
          monthlyTotals={monthlyTotals}
          monthlyTarget={monthlyTarget}
        />
      </section>

      {/* Daily Activity Heatmap */}
      <section
        aria-label="Daily activity heatmap"
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold">Daily Activity Heatmap</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Visual consistency across {selectedYear}
            </p>
          </div>

          <select
            aria-label="Heatmap filter"
            value={heatmapScope}
            onChange={(e) => setHeatmapScope(e.target.value)}
            className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="all">All Pillars</option>
            <optgroup label="By Pillar">
              <option value="physical">Physical</option>
              <option value="mental">Mental</option>
              <option value="spiritual">Spiritual</option>
            </optgroup>
            <optgroup label="By Metric">
              {METRIC_ORDER.map((m) => (
                <option key={m} value={m}>
                  {METRIC_META[m].label}
                </option>
              ))}
            </optgroup>
          </select>
        </div>

        <ActivityHeatmap
          year={selectedYear}
          filter={heatmapFilter}
          dayMap={heatmapMap}
        />
      </section>

      {/* Recent Finished Books & Papers Highlight */}
      <BooksAndPapersShelf entries={entries} year={selectedYear} />
    </div>
  );
}

function BooksAndPapersShelf({
  entries,
  year,
}: {
  entries: ReturnType<typeof useApp>['entries'];
  year: number;
}) {
  const readingItems = useMemo(() => {
    const prefix = `${year}-`;
    return entries
      .filter(
        (e) =>
          !e.deleted &&
          e.date.startsWith(prefix) &&
          (e.metric === 'books_read' || e.metric === 'papers_read')
      )
      .sort((a, b) => (a.date !== b.date ? (a.date < b.date ? 1 : -1) : 0))
      .slice(0, 12);
  }, [entries, year]);

  if (readingItems.length === 0) return null;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-base font-bold">Reading Log ({year})</h2>
      <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
        Books and papers finished this year
      </p>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {readingItems.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-3 py-2.5 text-sm"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-indigo-500/12 px-2 py-0.5 text-[10px] font-semibold uppercase text-indigo-700 dark:text-indigo-300">
                  {item.metric === 'books_read' ? 'Book' : 'Paper'}
                </span>
                <span className="truncate font-medium text-slate-900 dark:text-white">
                  {item.note || formatMetricValue(item.metric, item.value)}
                </span>
              </div>
            </div>
            <span className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {item.date}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
