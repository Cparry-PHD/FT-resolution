import { useMemo, useState } from 'react';
import type { Pillar } from '../types/models';
import {
  getAllDatesInYear,
  MONTH_LABELS,
  parseLocalDate,
} from '../lib/dates';
import type { HeatmapDayCell, HeatmapFilter } from '../lib/metrics';
import { METRIC_META } from '../lib/metrics';

interface ActivityHeatmapProps {
  year: number;
  filter: HeatmapFilter;
  dayMap: Map<string, HeatmapDayCell>;
}

const LEVEL_PALETTES: Record<'all' | Pillar, [string, string, string, string, string]> = {
  all: [
    'bg-slate-100 dark:bg-slate-800/90',
    'bg-emerald-200 dark:bg-emerald-900/70',
    'bg-emerald-400 dark:bg-emerald-700',
    'bg-emerald-500 dark:bg-emerald-500',
    'bg-emerald-600 dark:bg-emerald-400',
  ],
  physical: [
    'bg-slate-100 dark:bg-slate-800/90',
    'bg-emerald-200 dark:bg-emerald-900/70',
    'bg-emerald-400 dark:bg-emerald-700',
    'bg-emerald-500 dark:bg-emerald-500',
    'bg-emerald-600 dark:bg-emerald-400',
  ],
  mental: [
    'bg-slate-100 dark:bg-slate-800/90',
    'bg-indigo-200 dark:bg-indigo-900/70',
    'bg-indigo-400 dark:bg-indigo-700',
    'bg-indigo-500 dark:bg-indigo-500',
    'bg-indigo-600 dark:bg-indigo-400',
  ],
  spiritual: [
    'bg-slate-100 dark:bg-slate-800/90',
    'bg-amber-200 dark:bg-amber-900/70',
    'bg-amber-400 dark:bg-amber-700',
    'bg-amber-500 dark:bg-amber-500',
    'bg-amber-600 dark:bg-amber-400',
  ],
};

export function ActivityHeatmap({ year, filter, dayMap }: ActivityHeatmapProps) {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const paletteKey: 'all' | Pillar =
    filter.type === 'all'
      ? 'all'
      : filter.type === 'pillar'
        ? filter.pillar
        : METRIC_META[filter.metric].pillar;

  const palette = LEVEL_PALETTES[paletteKey];

  const { weeks, monthLabels, activeDays } = useMemo(() => {
    const dates = getAllDatesInYear(year);
    const firstDayOfWeek = parseLocalDate(dates[0]).getDay(); // 0=Sun..6=Sat

    const gridWeeks: (string | null)[][] = [];
    let currentWeek: (string | null)[] = new Array<string | null>(
      firstDayOfWeek
    ).fill(null);

    const monthStartCols = new Map<number, string>();
    let activeCount = 0;

    for (const dateStr of dates) {
      const cell = dayMap.get(dateStr);
      if (cell && cell.level > 0) activeCount++;

      const dayOfMonth = Number(dateStr.slice(8, 10));
      if (dayOfMonth === 1) {
        const monthIdx = Number(dateStr.slice(5, 7)) - 1;
        monthStartCols.set(gridWeeks.length, MONTH_LABELS[monthIdx]);
      }

      currentWeek.push(dateStr);
      if (currentWeek.length === 7) {
        gridWeeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) currentWeek.push(null);
      gridWeeks.push(currentWeek);
    }

    return {
      weeks: gridWeeks,
      monthLabels: monthStartCols,
      activeDays: activeCount,
    };
  }, [year, dayMap]);

  const activeCell = selectedDate ? dayMap.get(selectedDate) : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-slate-600 dark:text-slate-300">
          {activeCell ? (
            <span>
              <strong className="font-semibold text-slate-900 dark:text-white">
                {activeCell.date}:
              </strong>{' '}
              {activeCell.summary}
            </span>
          ) : (
            <span>
              <strong className="font-semibold tabular-nums text-slate-900 dark:text-white">
                {activeDays}
              </strong>{' '}
              active {activeDays === 1 ? 'day' : 'days'} in {year} · tap a square
              for details
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>Less</span>
          {palette.map((cls, i) => (
            <span
              key={i}
              className={`h-3 w-3 rounded-[3px] ${cls}`}
              aria-hidden="true"
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-2 thin-scrollbar">
        <div className="inline-flex flex-col gap-1">
          {/* Month headers */}
          <div className="flex gap-[3px] pl-7">
            {weeks.map((_, colIdx) => (
              <div
                key={colIdx}
                className="w-[12px] shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500"
              >
                {monthLabels.get(colIdx) ?? ''}
              </div>
            ))}
          </div>

          <div className="flex gap-1.5">
            {/* Weekday labels */}
            <div className="grid grid-rows-7 gap-[3px] pr-1 text-[10px] text-slate-400 dark:text-slate-500">
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">Mon</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">Wed</span>
              <span className="h-[12px] leading-[12px]" />
              <span className="h-[12px] leading-[12px]">Fri</span>
              <span className="h-[12px] leading-[12px]" />
            </div>

            {/* Week columns */}
            <div className="flex gap-[3px]">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {week.map((dateStr, dIdx) => {
                    if (!dateStr) {
                      return (
                        <div
                          key={dIdx}
                          className="h-[12px] w-[12px] rounded-[3px] bg-transparent"
                        />
                      );
                    }
                    const cell = dayMap.get(dateStr);
                    const level = cell?.level ?? 0;
                    const isSelected = selectedDate === dateStr;
                    return (
                      <button
                        key={dateStr}
                        type="button"
                        onClick={() =>
                          setSelectedDate((cur) =>
                            cur === dateStr ? null : dateStr
                          )
                        }
                        onMouseEnter={() => setSelectedDate(dateStr)}
                        title={`${dateStr}: ${cell?.summary ?? 'No activity'}`}
                        aria-label={`${dateStr}: ${cell?.summary ?? 'No activity'}`}
                        className={`h-[12px] w-[12px] rounded-[3px] transition ${
                          palette[level]
                        } ${
                          isSelected
                            ? 'ring-2 ring-slate-900 ring-offset-1 dark:ring-white dark:ring-offset-slate-900'
                            : ''
                        }`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
