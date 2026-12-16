import { describe, expect, it, vi } from 'vitest';
import type { GoalsMap, LogEntry } from '../../types/models';
import { buildWidgetSnapshot, syncNativeHomeWidget } from '../widgetBridge';

describe('widgetBridge (Android homescreen widget)', () => {
  const entries: LogEntry[] = [
    {
      id: '1',
      date: '2026-12-16',
      pillar: 'physical',
      metric: 'pushups',
      value: 2500,
      updatedAt: '2026-12-16T10:00:00.000Z',
      deleted: false,
    },
    {
      id: '2',
      date: '2026-12-16',
      pillar: 'physical',
      metric: 'miles_ran',
      value: 125.5,
      updatedAt: '2026-12-16T10:00:00.000Z',
      deleted: false,
    },
    {
      id: '3',
      date: '2026-12-16',
      pillar: 'mental',
      metric: 'books_read',
      value: 6,
      updatedAt: '2026-12-16T10:00:00.000Z',
      deleted: false,
    },
    {
      id: '4',
      date: '2026-12-16',
      pillar: 'mental',
      metric: 'papers_read',
      value: 12,
      updatedAt: '2026-12-16T10:00:00.000Z',
      deleted: false,
    },
    {
      id: '5',
      date: '2026-12-16',
      pillar: 'spiritual',
      metric: 'scripture_study',
      value: 15,
      updatedAt: '2026-12-16T10:00:00.000Z',
      deleted: false,
    },
    {
      id: '6',
      date: '2026-12-16',
      pillar: 'spiritual',
      metric: 'reflection_meditation',
      value: true,
      updatedAt: '2026-12-16T10:00:00.000Z',
      deleted: false,
    },
  ];

  const goals: GoalsMap = {
    pushups: { '2026': { target: 10000, updatedAt: '2026-01-01T00:00:00.000Z' } },
    miles_ran: { '2026': { target: 500, updatedAt: '2026-01-01T00:00:00.000Z' } },
    books_read: { '2026': { target: 12, updatedAt: '2026-01-01T00:00:00.000Z' } },
    papers_read: { '2026': { target: 24, updatedAt: '2026-01-01T00:00:00.000Z' } },
    scripture_study: { '2026': { target: 30, updatedAt: '2026-01-01T00:00:00.000Z' } },
  };

  it('computes accurate progress percentages and labels across all three areas', () => {
    const snap = buildWidgetSnapshot(entries, goals, '2026-12-16');
    expect(snap.year).toBe(2026);
    expect(snap.physical.pushupsPct).toBe(25);
    expect(snap.physical.milesPct).toBe(25);
    expect(snap.mental.booksPct).toBe(50);
    expect(snap.mental.papersPct).toBe(50);
    expect(snap.spiritual.studyPct).toBe(50);
    expect(snap.spiritual.studyLabel).toBe('15 / 30 min');
    expect(snap.spiritual.meditationLabel).toBe('Done · 3% (1d)');
    expect(snap.spiritual.meditationPct).toBe(3);
  });

  it('forwards JSON payload to native PillarsWidget plugin only inside Capacitor', () => {
    const updateWidget = vi.fn().mockResolvedValue(undefined);
    const g = globalThis as unknown as { Capacitor?: unknown };
    const prev = g.Capacitor;

    try {
      // No-op on web/PWA
      g.Capacitor = undefined;
      syncNativeHomeWidget(entries, goals, '2026-12-16');
      expect(updateWidget).not.toHaveBeenCalled();

      // Active inside native Capacitor APK
      g.Capacitor = {
        isNativePlatform: () => true,
        Plugins: { PillarsWidget: { updateWidget } },
      };
      syncNativeHomeWidget(entries, goals, '2026-12-16');
      expect(updateWidget).toHaveBeenCalledTimes(1);
      const parsed = JSON.parse(updateWidget.mock.calls[0][0].payload);
      expect(parsed.physical.pushupsPct).toBe(25);
    } finally {
      g.Capacitor = prev;
    }
  });
});
