import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Plus,
  ScrollText,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addDays,
  formatDisplayDate,
  getYearFromDate,
} from '../lib/dates';
import {
  computeStreakStats,
  formatMetricValue,
  formatNumber,
  getBooleanCompletedDates,
  getEffectiveGoal,
  getNumericSumForDate,
  getNumericSumForYear,
  isBooleanCompletedOnDate,
  METRIC_META,
  PILLAR_META,
} from '../lib/metrics';
import type { Metric } from '../types/models';
import { SyncControls } from '../components/SyncControls';

export function TodayView() {
  const {
    entries,
    goals,
    today,
    selectedDate,
    setSelectedDate,
    logNumericEntry,
    toggleReflection,
    deleteEntry,
  } = useApp();

  const [pushupInput, setPushupInput] = useState('');
  const [milesInput, setMilesInput] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookCount, setBookCount] = useState('1');
  const [paperTitle, setPaperTitle] = useState('');
  const [paperCount, setPaperCount] = useState('1');
  const [studyInput, setStudyInput] = useState('');
  const [studyNote, setStudyNote] = useState('');

  const selectedYear = getYearFromDate(selectedDate);
  const displayDate = formatDisplayDate(selectedDate, today);

  // Totals for selected date & year
  const pushupsDay = getNumericSumForDate(entries, 'pushups', selectedDate);
  const pushupsYear = getNumericSumForYear(entries, 'pushups', selectedYear);
  const pushupsGoal = getEffectiveGoal(goals, 'pushups', selectedYear);

  const milesDay = getNumericSumForDate(entries, 'miles_ran', selectedDate);
  const milesYear = getNumericSumForYear(entries, 'miles_ran', selectedYear);
  const milesGoal = getEffectiveGoal(goals, 'miles_ran', selectedYear);

  const booksDay = getNumericSumForDate(entries, 'books_read', selectedDate);
  const booksYear = getNumericSumForYear(entries, 'books_read', selectedYear);
  const booksGoal = getEffectiveGoal(goals, 'books_read', selectedYear);

  const papersDay = getNumericSumForDate(entries, 'papers_read', selectedDate);
  const papersYear = getNumericSumForYear(entries, 'papers_read', selectedYear);
  const papersGoal = getEffectiveGoal(goals, 'papers_read', selectedYear);

  const studyDay = getNumericSumForDate(entries, 'scripture_study', selectedDate);
  const studyGoal = getEffectiveGoal(goals, 'scripture_study', selectedYear);

  const reflectionDone = isBooleanCompletedOnDate(
    entries,
    'reflection_meditation',
    selectedDate
  );

  const reflectionStats = useMemo(() => {
    const completedDates = getBooleanCompletedDates(
      entries,
      'reflection_meditation'
    );
    return computeStreakStats(completedDates, today, selectedYear);
  }, [entries, today, selectedYear]);

  const entriesForSelectedDate = useMemo(
    () =>
      entries
        .filter((e) => !e.deleted && e.date === selectedDate)
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    [entries, selectedDate]
  );

  const submitNumeric = async (
    e: React.FormEvent,
    metric: Metric,
    rawVal: string,
    clearVal: () => void,
    note?: string,
    clearNote?: () => void
  ) => {
    e.preventDefault();
    const num = Number(rawVal);
    if (!Number.isFinite(num) || num <= 0) return;
    await logNumericEntry(metric, num, selectedDate, note);
    clearVal();
    clearNote?.();
  };

  return (
    <div className="space-y-5">
      {/* Header + Date Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, -1))}
              aria-label="Previous day"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>

            <label className="relative flex min-h-[36px] cursor-pointer items-center gap-2 rounded-lg px-3 py-1 transition hover:bg-slate-100 dark:hover:bg-slate-800">
              <Calendar className="h-4 w-4 text-slate-400" />
              <div className="text-left leading-tight">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {displayDate.primary}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {displayDate.secondary}
                </div>
              </div>
              <input
                type="date"
                aria-label="Select date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>

            <button
              type="button"
              onClick={() => setSelectedDate(addDays(selectedDate, 1))}
              aria-label="Next day"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </div>

          {!displayDate.isToday && (
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="inline-flex min-h-[36px] items-center rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
            >
              Jump to Today
            </button>
          )}
        </div>

        {/* Desktop/Tablet compact sync bar on Today header */}
        <div className="hidden md:block">
          <SyncControls compact />
        </div>
      </div>

      {/* Three Pillar Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* PHYSICAL PILLAR */}
        <section
          aria-label="Physical pillar"
          className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                <Dumbbell className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold tracking-tight">Physical</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {PILLAR_META.physical.subtitle}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              {selectedYear}
            </span>
          </div>

          {/* Pushups */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/40">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">Pushups</h3>
              <span className="text-xs font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                {pushupsDay > 0 ? `+${formatNumber(pushupsDay)} logged` : '0 logged'}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                {formatNumber(pushupsYear)} / {formatNumber(pushupsGoal)} reps
              </span>
              <span className="tabular-nums font-medium">
                {Math.min(999, Math.round((pushupsYear / pushupsGoal) * 100))}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{
                  width: `${Math.min(100, (pushupsYear / pushupsGoal) * 100)}%`,
                }}
              />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {METRIC_META.pushups.quickAdds.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => void logNumericEntry('pushups', amt, selectedDate)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-emerald-200/80 bg-white text-sm font-semibold tabular-nums text-emerald-700 shadow-2xs transition hover:bg-emerald-50 active:scale-[0.97] dark:border-emerald-500/25 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
                >
                  +{amt}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) =>
                void submitNumeric(e, 'pushups', pushupInput, () =>
                  setPushupInput('')
                )
              }
              className="mt-2.5 flex gap-2"
            >
              <input
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                placeholder="Custom reps"
                aria-label="Custom pushups"
                value={pushupInput}
                onChange={(e) => setPushupInput(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm tabular-nums placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={!pushupInput || Number(pushupInput) <= 0}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3.5 text-sm font-semibold text-white transition hover:bg-emerald-500 active:scale-[0.97] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>
          </div>

          {/* Miles Ran */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/40">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Footprints className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <h3 className="text-sm font-semibold">Miles Ran</h3>
              </div>
              <span className="text-xs font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                {milesDay > 0 ? `+${formatNumber(milesDay)} mi` : '0 mi'}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                {formatNumber(milesYear)} / {formatNumber(milesGoal)} mi
              </span>
              <span className="tabular-nums font-medium">
                {Math.min(999, Math.round((milesYear / milesGoal) * 100))}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{
                  width: `${Math.min(100, (milesYear / milesGoal) * 100)}%`,
                }}
              />
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {METRIC_META.miles_ran.quickAdds.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => void logNumericEntry('miles_ran', amt, selectedDate)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-emerald-200/80 bg-white text-sm font-semibold tabular-nums text-emerald-700 shadow-2xs transition hover:bg-emerald-50 active:scale-[0.97] dark:border-emerald-500/25 dark:bg-slate-900 dark:text-emerald-300 dark:hover:bg-emerald-500/15"
                >
                  +{amt.toFixed(1)} mi
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) =>
                void submitNumeric(e, 'miles_ran', milesInput, () =>
                  setMilesInput('')
                )
              }
              className="mt-2.5 flex gap-2"
            >
              <input
                type="number"
                inputMode="decimal"
                min="0.1"
                step="0.1"
                placeholder="Custom miles (e.g. 4.2)"
                aria-label="Custom miles ran"
                value={milesInput}
                onChange={(e) => setMilesInput(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm tabular-nums placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={!milesInput || Number(milesInput) <= 0}
                className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-emerald-600 px-3.5 text-sm font-semibold text-white transition hover:bg-emerald-500 active:scale-[0.97] disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>
          </div>
        </section>

        {/* MENTAL PILLAR */}
        <section
          aria-label="Mental pillar"
          className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-400">
                <BookOpen className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold tracking-tight">Mental</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {PILLAR_META.mental.subtitle}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              {selectedYear}
            </span>
          </div>

          {/* Books Read */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/40">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">Books Read</h3>
              <span className="text-xs font-medium tabular-nums text-indigo-600 dark:text-indigo-400">
                {booksDay > 0 ? `+${booksDay} today` : `${booksYear} this year`}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                {formatNumber(booksYear)} / {formatNumber(booksGoal)} books
              </span>
              <span className="tabular-nums font-medium">
                {Math.min(999, Math.round((booksYear / booksGoal) * 100))}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                style={{
                  width: `${Math.min(100, (booksYear / booksGoal) * 100)}%`,
                }}
              />
            </div>

            <form
              onSubmit={(e) =>
                void submitNumeric(
                  e,
                  'books_read',
                  bookCount,
                  () => setBookCount('1'),
                  bookTitle,
                  () => setBookTitle('')
                )
              }
              className="mt-3 space-y-2"
            >
              <input
                type="text"
                placeholder="Book title or note (optional)"
                aria-label="Book title or note"
                value={bookTitle}
                onChange={(e) => setBookTitle(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  aria-label="Books count"
                  value={bookCount}
                  onChange={(e) => setBookCount(e.target.value)}
                  className="min-h-[40px] w-20 rounded-xl border border-slate-200 bg-white px-3 text-center text-sm font-medium tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!bookCount || Number(bookCount) <= 0}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white transition hover:bg-indigo-500 active:scale-[0.98] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  Log Book{Number(bookCount) > 1 ? 's' : ''}
                </button>
              </div>
            </form>
          </div>

          {/* Papers Read */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/40">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <ScrollText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-sm font-semibold">Papers Read</h3>
              </div>
              <span className="text-xs font-medium tabular-nums text-indigo-600 dark:text-indigo-400">
                {papersDay > 0 ? `+${papersDay} today` : `${papersYear} this year`}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="tabular-nums">
                {formatNumber(papersYear)} / {formatNumber(papersGoal)} papers
              </span>
              <span className="tabular-nums font-medium">
                {Math.min(999, Math.round((papersYear / papersGoal) * 100))}%
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                style={{
                  width: `${Math.min(100, (papersYear / papersGoal) * 100)}%`,
                }}
              />
            </div>

            <form
              onSubmit={(e) =>
                void submitNumeric(
                  e,
                  'papers_read',
                  paperCount,
                  () => setPaperCount('1'),
                  paperTitle,
                  () => setPaperTitle('')
                )
              }
              className="mt-3 space-y-2"
            >
              <input
                type="text"
                placeholder="Paper title or note (optional)"
                aria-label="Paper title or note"
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  aria-label="Papers count"
                  value={paperCount}
                  onChange={(e) => setPaperCount(e.target.value)}
                  className="min-h-[40px] w-20 rounded-xl border border-slate-200 bg-white px-3 text-center text-sm font-medium tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!paperCount || Number(paperCount) <= 0}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-sm font-semibold text-white transition hover:bg-indigo-500 active:scale-[0.98] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  Log Paper{Number(paperCount) > 1 ? 's' : ''}
                </button>
              </div>
            </form>
          </div>
        </section>

        {/* SPIRITUAL PILLAR */}
        <section
          aria-label="Spiritual pillar"
          className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 md:col-span-2 xl:col-span-1"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-400">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-sm font-bold tracking-tight">Spiritual</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {PILLAR_META.spiritual.subtitle}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              Daily
            </span>
          </div>

          {/* Scripture / Conference Talk Study */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/40">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold">
                Scripture / Conference Study
              </h3>
              <span className="text-xs font-medium tabular-nums text-amber-600 dark:text-amber-400">
                {studyDay} / {studyGoal} min
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{
                  width: `${Math.min(100, (studyDay / studyGoal) * 100)}%`,
                }}
              />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {METRIC_META.scripture_study.quickAdds.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() =>
                    void logNumericEntry(
                      'scripture_study',
                      mins,
                      selectedDate,
                      studyNote
                    ).then(() => setStudyNote(''))
                  }
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-amber-200/80 bg-white text-sm font-semibold tabular-nums text-amber-700 shadow-2xs transition hover:bg-amber-50 active:scale-[0.97] dark:border-amber-500/25 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-amber-500/15"
                >
                  +{mins}m
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) =>
                void submitNumeric(
                  e,
                  'scripture_study',
                  studyInput,
                  () => setStudyInput(''),
                  studyNote,
                  () => setStudyNote('')
                )
              }
              className="mt-2.5 space-y-2"
            >
              <input
                type="text"
                placeholder="Chapter or talk title (optional)"
                aria-label="Study note"
                value={studyNote}
                onChange={(e) => setStudyNote(e.target.value)}
                className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  step="1"
                  placeholder="Custom min"
                  aria-label="Custom study minutes"
                  value={studyInput}
                  onChange={(e) => setStudyInput(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm tabular-nums placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!studyInput || Number(studyInput) <= 0}
                  className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-amber-600 px-3.5 text-sm font-semibold text-white transition hover:bg-amber-500 active:scale-[0.97] disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" />
                  Add
                </button>
              </div>
            </form>
          </div>

          {/* Reflection & Meditation */}
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800/80 dark:bg-slate-950/40">
            <button
              type="button"
              role="checkbox"
              aria-checked={reflectionDone}
              onClick={() =>
                void toggleReflection(selectedDate, !reflectionDone)
              }
              className={`flex w-full min-h-[54px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                reflectionDone
                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-100'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <div>
                <div className="text-sm font-semibold">
                  Reflection & Meditation
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {reflectionDone
                    ? 'Completed for this date'
                    : 'Tap to mark completed'}
                </div>
              </div>
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition ${
                  reflectionDone
                    ? 'border-amber-500 bg-amber-500 text-white'
                    : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                }`}
              >
                {reflectionDone && <Check className="h-4 w-4 stroke-[3]" />}
              </span>
            </button>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg bg-white px-2 py-2 dark:bg-slate-900">
                <div className="flex items-center justify-center gap-1 text-base font-bold tabular-nums text-amber-600 dark:text-amber-400">
                  <Flame className="h-3.5 w-3.5" />
                  {reflectionStats.currentStreak}
                </div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Current streak
                </div>
              </div>
              <div className="rounded-lg bg-white px-2 py-2 dark:bg-slate-900">
                <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {reflectionStats.longestStreak}
                </div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  Longest
                </div>
              </div>
              <div className="rounded-lg bg-white px-2 py-2 dark:bg-slate-900">
                <div className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
                  {reflectionStats.completionRate30d}%
                </div>
                <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  30-day rate
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Selected Date Activity Summary */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight">
            Logged on {displayDate.primary}
          </h2>
          <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
            {entriesForSelectedDate.length}{' '}
            {entriesForSelectedDate.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {entriesForSelectedDate.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">
            No entries logged for {displayDate.secondary} yet. Use the quick
            buttons above to get started.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {entriesForSelectedDate.map((entry) => {
              const meta = METRIC_META[entry.metric];
              const pMeta = PILLAR_META[entry.pillar];
              return (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${pMeta.badgeClasses}`}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className="text-sm font-semibold tabular-nums">
                        {formatMetricValue(entry.metric, entry.value)}
                      </span>
                    </div>
                    {entry.note && (
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {entry.note}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteEntry(entry.id)}
                    aria-label={`Delete ${meta.label} entry`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
