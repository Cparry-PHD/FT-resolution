import { useMemo, useState } from 'react';
import { Check, Pencil, Search, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  formatMetricValue,
  METRIC_META,
  METRIC_ORDER,
  PILLAR_META,
  PILLAR_ORDER,
} from '../lib/metrics';
import { MONTH_LABELS } from '../lib/dates';
import type { LogEntry, Metric, Pillar } from '../types/models';

export function HistoryView() {
  const { entries, updateEntry, deleteEntry } = useApp();

  const [search, setSearch] = useState('');
  const [pillarFilter, setPillarFilter] = useState<'all' | Pillar>('all');
  const [metricFilter, setMetricFilter] = useState<'all' | Metric>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all'); // YYYY-MM or 'all'

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editBoolValue, setEditBoolValue] = useState(true);
  const [editNote, setEditNote] = useState('');

  const activeEntries = useMemo(
    () =>
      entries
        .filter((e) => !e.deleted)
        .sort((a, b) => {
          if (a.date !== b.date) return a.date < b.date ? 1 : -1;
          return a.updatedAt < b.updatedAt ? 1 : -1;
        }),
    [entries]
  );

  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    for (const e of activeEntries) {
      set.add(e.date.slice(0, 7));
    }
    return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
  }, [activeEntries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeEntries.filter((e) => {
      if (pillarFilter !== 'all' && e.pillar !== pillarFilter) return false;
      if (metricFilter !== 'all' && e.metric !== metricFilter) return false;
      if (monthFilter !== 'all' && !e.date.startsWith(monthFilter)) return false;
      if (q) {
        const meta = METRIC_META[e.metric];
        const haystack =
          `${meta.label} ${meta.shortLabel} ${e.pillar} ${e.note ?? ''} ${e.date}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [activeEntries, pillarFilter, metricFilter, monthFilter, search]);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; items: LogEntry[] }[] = [];
    for (const entry of filteredEntries) {
      const last = groups[groups.length - 1];
      if (last && last.date === entry.date) {
        last.items.push(entry);
      } else {
        groups.push({ date: entry.date, items: [entry] });
      }
    }
    return groups;
  }, [filteredEntries]);

  const startEdit = (entry: LogEntry) => {
    setEditingId(entry.id);
    setEditDate(entry.date);
    if (typeof entry.value === 'boolean') {
      setEditBoolValue(entry.value);
      setEditValue('');
    } else {
      setEditValue(String(entry.value));
    }
    setEditNote(entry.note ?? '');
  };

  const cancelEdit = () => {
    setEditingId(null);
  };

  const saveEdit = async (entry: LogEntry) => {
    const meta = METRIC_META[entry.metric];
    if (meta.valueType === 'boolean') {
      await updateEntry(entry.id, {
        date: editDate || entry.date,
        value: editBoolValue,
        note: editNote,
      });
    } else {
      const num = Number(editValue);
      if (!Number.isFinite(num) || num <= 0) return;
      await updateEntry(entry.id, {
        date: editDate || entry.date,
        value: num,
        note: editNote,
      });
    }
    setEditingId(null);
  };

  const formatMonthOption = (ym: string) => {
    const [y, m] = ym.split('-');
    return `${MONTH_LABELS[Number(m) - 1] ?? m} ${y}`;
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight md:text-2xl">
            Log & History
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filteredEntries.length} matching{' '}
            {filteredEntries.length === 1 ? 'entry' : 'entries'}
          </p>
        </div>
      </div>

      {/* Filters Card */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            placeholder="Search book titles, paper titles, notes, or dates..."
            aria-label="Search log entries"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950/50 dark:text-white dark:focus:bg-slate-900"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPillarFilter('all');
                setMetricFilter('all');
              }}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition ${
                pillarFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              All Pillars
            </button>
            {PILLAR_ORDER.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setPillarFilter(p);
                  if (
                    metricFilter !== 'all' &&
                    METRIC_META[metricFilter].pillar !== p
                  ) {
                    setMetricFilter('all');
                  }
                }}
                className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold transition ${
                  pillarFilter === p
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {PILLAR_META[p].label}
              </button>
            ))}
          </div>

          <div className="ml-auto flex flex-wrap gap-2">
            <select
              aria-label="Filter by metric"
              value={metricFilter}
              onChange={(e) => setMetricFilter(e.target.value as 'all' | Metric)}
              className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All Metrics</option>
              {METRIC_ORDER.filter(
                (m) =>
                  pillarFilter === 'all' || METRIC_META[m].pillar === pillarFilter
              ).map((m) => (
                <option key={m} value={m}>
                  {METRIC_META[m].label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All Months</option>
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {formatMonthOption(ym)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grouped Entries List */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            No matching log entries found.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Log an activity in the Today view or adjust your filters.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map((group) => (
            <section
              key={group.date}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <header className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/40">
                <h2 className="text-xs font-bold tabular-nums uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {group.date}
                </h2>
                <span className="text-[11px] tabular-nums text-slate-400">
                  {group.items.length}{' '}
                  {group.items.length === 1 ? 'item' : 'items'}
                </span>
              </header>

              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {group.items.map((entry) => {
                  const meta = METRIC_META[entry.metric];
                  const pMeta = PILLAR_META[entry.pillar];
                  const isEditing = editingId === entry.id;

                  if (isEditing) {
                    return (
                      <li key={entry.id} className="bg-slate-50/80 p-4 dark:bg-slate-800/40">
                        <div className="mb-2 flex items-center justify-between">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${pMeta.badgeClasses}`}
                          >
                            Editing {meta.label}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              Date
                            </label>
                            <input
                              type="date"
                              aria-label="Edit date"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {meta.valueType === 'boolean' ? 'Status' : `Value (${meta.unit})`}
                            </label>
                            {meta.valueType === 'boolean' ? (
                              <select
                                aria-label="Edit completion status"
                                value={editBoolValue ? 'true' : 'false'}
                                onChange={(e) =>
                                  setEditBoolValue(e.target.value === 'true')
                                }
                                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                              >
                                <option value="true">Completed</option>
                                <option value="false">Not completed</option>
                              </select>
                            ) : (
                              <input
                                type="number"
                                inputMode={
                                  meta.valueType === 'decimal'
                                    ? 'decimal'
                                    : 'numeric'
                                }
                                step={meta.valueType === 'decimal' ? '0.1' : '1'}
                                min={meta.valueType === 'decimal' ? '0.1' : '1'}
                                aria-label="Edit value"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm tabular-nums dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                              />
                            )}
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              Title / Note
                            </label>
                            <input
                              type="text"
                              aria-label="Edit note"
                              placeholder={meta.notePlaceholder ?? 'Optional note'}
                              value={editNote}
                              onChange={(e) => setEditNote(e.target.value)}
                              className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm dark:border-slate-600 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                        </div>

                        <div className="mt-3 flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={cancelEdit}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <X className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => void saveEdit(entry)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Save
                          </button>
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li
                      key={entry.id}
                      className="flex items-start justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${pMeta.badgeClasses}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatMetricValue(entry.metric, entry.value)}
                          </span>
                        </div>
                        {entry.note && (
                          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                            {entry.note}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          aria-label={`Edit ${meta.label} entry`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteEntry(entry.id)}
                          aria-label={`Delete ${meta.label} entry`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
