import { useState } from 'react';
import type { Metric } from '../types/models';
import { MONTH_LABELS } from '../lib/dates';
import {
  formatMetricValue,
  formatNumber,
  METRIC_META,
  PILLAR_META,
} from '../lib/metrics';

interface MonthlyBarChartProps {
  metric: Metric;
  year: number;
  monthlyTotals: number[];
  monthlyTarget?: number;
}

export function MonthlyBarChart({
  metric,
  year,
  monthlyTotals,
  monthlyTarget,
}: MonthlyBarChartProps) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const meta = METRIC_META[metric];
  const pillarMeta = PILLAR_META[meta.pillar];

  const maxData = Math.max(...monthlyTotals, monthlyTarget ?? 0, 1);
  // Round nice ceiling
  const yMax = maxData * 1.15;

  const width = 620;
  const height = 210;
  const padLeft = 44;
  const padRight = 12;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const slotW = plotW / 12;
  const barW = Math.min(28, slotW * 0.58);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => ({
    value: yMax * f,
    y: padTop + plotH * (1 - f),
  }));

  const targetY =
    monthlyTarget && monthlyTarget > 0
      ? padTop + plotH * (1 - monthlyTarget / yMax)
      : null;

  const totalYear = monthlyTotals.reduce((a, b) => a + b, 0);
  const activeVal = selectedIdx !== null ? monthlyTotals[selectedIdx] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="text-slate-600 dark:text-slate-300">
          {selectedIdx !== null && activeVal !== null ? (
            <span>
              <strong className="font-semibold text-slate-900 dark:text-white">
                {MONTH_LABELS[selectedIdx]} {year}:
              </strong>{' '}
              <span className="tabular-nums">
                {formatMetricValue(metric, activeVal)}
              </span>
            </span>
          ) : (
            <span>
              {year} total:{' '}
              <strong className="font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatMetricValue(metric, totalYear)}
              </strong>
            </span>
          )}
        </div>
        {monthlyTarget && monthlyTarget > 0 && (
          <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-slate-400 dark:border-slate-500" />
            <span className="tabular-nums">
              Monthly pace: {formatNumber(monthlyTarget, meta.valueType === 'decimal' ? 1 : 0)}{' '}
              {meta.unit}
            </span>
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto thin-scrollbar">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-auto w-full min-w-[320px] select-none"
          role="img"
          aria-label={`Monthly ${meta.label} bar chart for ${year}`}
        >
          {/* Horizontal gridlines + Y labels */}
          {ticks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={t.y}
                y2={t.y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={t.y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] tabular-nums dark:fill-slate-500"
              >
                {t.value >= 1000
                  ? `${(t.value / 1000).toFixed(1)}k`
                  : meta.valueType === 'decimal' && t.value < 10
                    ? t.value.toFixed(1)
                    : Math.round(t.value)}
              </text>
            </g>
          ))}

          {/* Monthly pace reference line */}
          {targetY !== null && (
            <line
              x1={padLeft}
              x2={width - padRight}
              y1={targetY}
              y2={targetY}
              strokeDasharray="4 4"
              strokeWidth="1.5"
              className="stroke-slate-400 dark:stroke-slate-500"
            />
          )}

          {/* Bars */}
          {monthlyTotals.map((val, i) => {
            const barH = val > 0 ? Math.max(3, (val / yMax) * plotH) : 0;
            const cx = padLeft + slotW * i + slotW / 2;
            const x = cx - barW / 2;
            const y = padTop + plotH - barH;
            const isSelected = selectedIdx === i;

            return (
              <g
                key={MONTH_LABELS[i]}
                onMouseEnter={() => setSelectedIdx(i)}
                onMouseLeave={() => setSelectedIdx(null)}
                onClick={() =>
                  setSelectedIdx((cur) => (cur === i ? null : i))
                }
                className="cursor-pointer"
              >
                {/* Invisible hit column */}
                <rect
                  x={padLeft + slotW * i}
                  y={padTop}
                  width={slotW}
                  height={plotH + padBottom}
                  fill="transparent"
                />
                {barH > 0 ? (
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={4}
                    fill={pillarMeta.accentHex}
                    opacity={
                      selectedIdx === null || isSelected ? 0.92 : 0.45
                    }
                    className="transition-opacity duration-150"
                  />
                ) : (
                  <rect
                    x={x}
                    y={padTop + plotH - 2}
                    width={barW}
                    height={2}
                    rx={1}
                    className="fill-slate-200 dark:fill-slate-800"
                  />
                )}
                {isSelected && val > 0 && (
                  <text
                    x={cx}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    className="fill-slate-800 text-[10px] font-semibold tabular-nums dark:fill-slate-100"
                  >
                    {formatNumber(val)}
                  </text>
                )}
                <text
                  x={cx}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10px] font-medium ${
                    isSelected
                      ? 'fill-slate-900 dark:fill-white'
                      : 'fill-slate-500 dark:fill-slate-400'
                  }`}
                >
                  {MONTH_LABELS[i]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
