import React from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Monitor,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import type { AppView, ThemePreference } from '../types/models';
import { useApp } from '../context/AppContext';
import { SyncControls } from './SyncControls';
import { UndoToast } from './UndoToast';

const NAV_ITEMS: {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'today', label: 'Today', icon: CheckCircle2 },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'history', label: 'Log', icon: ClipboardList },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const VIEW_TITLES: Record<AppView, string> = {
  today: 'Today',
  progress: 'Progress',
  history: 'Log & History',
  settings: 'Settings',
};

function BrandMark() {
  return (
    <div className="flex h-8 w-8 shrink-0 items-end justify-center gap-[3px] rounded-lg bg-slate-900 px-1.5 pb-1.5 pt-1 shadow-xs dark:bg-slate-800">
      <span className="h-3.5 w-1.5 rounded-full bg-emerald-400" />
      <span className="h-5 w-1.5 rounded-full bg-indigo-400" />
      <span className="h-4 w-1.5 rounded-full bg-amber-400" />
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const { activeView, setActiveView, theme, setTheme } = useApp();

  const cycleTheme = () => {
    const order: ThemePreference[] = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const ThemeIcon =
    theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:flex">
      {/* Tablet / Desktop Left Sidebar */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-dvh md:w-64 md:shrink-0 md:flex-col md:border-r md:border-slate-200/80 md:bg-white md:px-4 md:py-5 dark:md:border-slate-800/80 dark:md:bg-slate-900">
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <div>
              <h1 className="text-base font-bold tracking-tight">Pillars</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Personal Goal Tracker
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={cycleTheme}
            title={`Theme: ${theme} (tap to cycle)`}
            aria-label={`Theme: ${theme}`}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <ThemeIcon className="h-4 w-4" />
          </button>
        </div>

        <nav
          aria-label="Primary navigation"
          className="mt-6 flex-1 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-4">
          <SyncControls />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Sticky Bar */}
        <header className="pt-safe sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/90 md:hidden">
          <div className="flex h-14 items-center justify-between gap-2 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark />
              <span className="truncate text-base font-bold tracking-tight">
                {VIEW_TITLES[activeView]}
              </span>
            </div>
            <SyncControls compact />
          </div>
        </header>

        <main className="bottom-nav-clearance mx-auto w-full max-w-6xl flex-1 px-4 pt-4 md:px-8 md:pt-7">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (iOS Home Indicator Safe) */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/95 md:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-medium transition ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-5 w-5 transition-transform ${
                    active ? 'scale-105 stroke-[2.25]' : ''
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <UndoToast />
    </div>
  );
}
