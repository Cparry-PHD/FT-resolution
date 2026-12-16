import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Github,
  Loader2,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  Target,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatShortTimestamp, getYearFromDate } from '../lib/dates';
import {
  EDITABLE_GOAL_METRICS,
  getEffectiveGoal,
  METRIC_META,
} from '../lib/metrics';
import type { Metric, ThemePreference } from '../types/models';

export function SettingsView() {
  const {
    goals,
    today,
    theme,
    setTheme,
    syncConfig,
    setSyncConfig,
    syncStatus,
    syncBusy,
    updateGoal,
    pullSync,
    pushSync,
    exportJson,
    exportCsv,
    importJson,
    showToast,
  } = useApp();

  const currentYear = getYearFromDate(today);
  const [goalYear, setGoalYear] = useState<string>(String(currentYear));
  const [goalDrafts, setGoalDrafts] = useState<Record<string, string>>({});
  const [savedGoalsBanner, setSavedGoalsBanner] = useState(false);

  const [configDraft, setConfigDraft] = useState(syncConfig);
  const [showToken, setShowToken] = useState(false);
  const [savedSyncBanner, setSavedSyncBanner] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const nextDrafts: Record<string, string> = {};
    for (const m of EDITABLE_GOAL_METRICS) {
      nextDrafts[m] = String(getEffectiveGoal(goals, m, goalYear));
    }
    setGoalDrafts(nextDrafts);
  }, [goals, goalYear]);

  useEffect(() => {
    setConfigDraft(syncConfig);
  }, [syncConfig]);

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    for (const metric of EDITABLE_GOAL_METRICS) {
      const val = Number(goalDrafts[metric]);
      if (Number.isFinite(val) && val > 0) {
        const current = getEffectiveGoal(goals, metric, goalYear);
        if (val !== current) {
          await updateGoal(metric as Metric, goalYear, val);
        }
      }
    }
    setSavedGoalsBanner(true);
    showToast({ message: `Saved ${goalYear} goal targets`, tone: 'success' });
    setTimeout(() => setSavedGoalsBanner(false), 2500);
  };

  const handleSaveSyncConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setSyncConfig({
      owner: configDraft.owner.trim(),
      repo: configDraft.repo.trim(),
      branch: configDraft.branch.trim() || 'main',
      filePath: configDraft.filePath.trim() || 'data.json',
      token: configDraft.token.trim(),
    });
    setSavedSyncBanner(true);
    showToast({ message: 'GitHub sync settings saved locally', tone: 'success' });
    setTimeout(() => setSavedSyncBanner(false), 2500);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await importJson(text);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Failed to import JSON',
        tone: 'error',
      });
    } finally {
      e.target.value = '';
    }
  };

  const themeOptions: {
    id: ThemePreference;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'system', label: 'System', icon: Monitor },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
  ];

  const yearChoices = [
    String(currentYear - 1),
    String(currentYear),
    String(currentYear + 1),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight md:text-2xl">
          Settings
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Manage goal targets, manual GitHub sync, appearance, and local backups
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Goal Targets */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="h-4.5 w-4.5 text-emerald-500" />
              <h2 className="text-base font-bold">Goal Targets</h2>
            </div>
            <select
              aria-label="Goal year"
              value={goalYear}
              onChange={(e) => setGoalYear(e.target.value)}
              className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold tabular-nums dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {yearChoices.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <form onSubmit={(e) => void handleSaveGoals(e)} className="space-y-3">
            {EDITABLE_GOAL_METRICS.map((metric) => {
              const meta = METRIC_META[metric];
              const periodLabel =
                meta.goalPeriod === 'daily' ? 'per day' : `in ${goalYear}`;
              return (
                <div
                  key={metric}
                  className="flex items-center justify-between gap-3"
                >
                  <label
                    htmlFor={`goal-${metric}`}
                    className="min-w-0 flex-1 text-sm font-medium text-slate-700 dark:text-slate-200"
                  >
                    <div>{meta.label}</div>
                    <div className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      Target ({meta.unit} {periodLabel})
                    </div>
                  </label>
                  <input
                    id={`goal-${metric}`}
                    type="number"
                    inputMode={
                      meta.valueType === 'decimal' ? 'decimal' : 'numeric'
                    }
                    step={meta.valueType === 'decimal' ? '0.1' : '1'}
                    min={meta.valueType === 'decimal' ? '0.1' : '1'}
                    value={goalDrafts[metric] ?? ''}
                    onChange={(e) =>
                      setGoalDrafts((prev) => ({
                        ...prev,
                        [metric]: e.target.value,
                      }))
                    }
                    className="min-h-[40px] w-28 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-right text-sm font-semibold tabular-nums focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
                  />
                </div>
              );
            })}

            <div className="pt-2">
              <button
                type="submit"
                className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99] dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                {savedGoalsBanner ? (
                  <>
                    <Check className="h-4 w-4" />
                    Saved Targets
                  </>
                ) : (
                  'Save Goal Targets'
                )}
              </button>
            </div>
          </form>
        </section>

        {/* Appearance & Local Backups */}
        <div className="space-y-6">
          {/* Theme */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold">Appearance</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Follows device dark/light mode by default, or pick a preference
            </p>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {themeOptions.map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    aria-pressed={active}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs dark:border-indigo-400 dark:bg-indigo-500'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Local Backups */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold">Local Backups</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Exports include entries & goals only (never your GitHub PAT).
              Importing JSON merges safely by entry ID and newest timestamp.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                onClick={exportJson}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Download className="h-4 w-4" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
              >
                <Upload className="h-4 w-4" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
            </div>
          </section>
        </div>
      </div>

      {/* Manual GitHub Sync */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Github className="mt-0.5 h-5 w-5 text-slate-800 dark:text-slate-200" />
            <div>
              <h2 className="text-base font-bold">
                Manual GitHub Cross-Device Sync
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Syncs to a separate private GitHub repo JSON file. Automatic
                sync is disabled — syncing runs only when you tap Pull or Push.
              </p>
            </div>
          </div>

          {syncStatus.hasUnsyncedChanges ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
              <span className="h-2 w-2 rounded-full bg-amber-500" />
              Unsynced local changes
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Check className="h-3.5 w-3.5" />
              No pending pushes
            </span>
          )}
        </div>

        <form
          onSubmit={handleSaveSyncConfig}
          className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div>
            <label
              htmlFor="gh-owner"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Owner / Username
            </label>
            <input
              id="gh-owner"
              type="text"
              autoComplete="off"
              placeholder="e.g. Cparry-PHD"
              value={configDraft.owner}
              onChange={(e) =>
                setConfigDraft((c) => ({ ...c, owner: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="gh-repo"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Private Data Repo
            </label>
            <input
              id="gh-repo"
              type="text"
              autoComplete="off"
              placeholder="e.g. pillars-data"
              value={configDraft.repo}
              onChange={(e) =>
                setConfigDraft((c) => ({ ...c, repo: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="gh-branch"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Branch
            </label>
            <input
              id="gh-branch"
              type="text"
              autoComplete="off"
              placeholder="main"
              value={configDraft.branch}
              onChange={(e) =>
                setConfigDraft((c) => ({ ...c, branch: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="gh-path"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              File Path
            </label>
            <input
              id="gh-path"
              type="text"
              autoComplete="off"
              placeholder="data.json"
              value={configDraft.filePath}
              onChange={(e) =>
                setConfigDraft((c) => ({ ...c, filePath: e.target.value }))
              }
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label
              htmlFor="gh-token"
              className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Fine-Grained Personal Access Token (stored locally on this device
              only)
            </label>
            <div className="relative">
              <input
                id="gh-token"
                type={showToken ? 'text' : 'password'}
                autoComplete="off"
                placeholder="github_pat_..."
                value={configDraft.token}
                onChange={(e) =>
                  setConfigDraft((c) => ({ ...c, token: e.target.value }))
                }
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-3 pr-10 font-mono text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950/60 dark:text-white"
              />
              <button
                type="button"
                onClick={() => setShowToken((s) => !s)}
                aria-label={showToken ? 'Hide token' : 'Show token'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showToken ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
              Grant repository permission &ldquo;Contents: Read and write&rdquo;
              for your private data repository only.
            </p>
          </div>

          <div className="flex items-end sm:col-span-2 lg:col-span-1">
            <button
              type="submit"
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
            >
              {savedSyncBanner ? (
                <>
                  <Check className="h-4 w-4" />
                  Saved
                </>
              ) : (
                'Save Config'
              )}
            </button>
          </div>
        </form>

        {/* Manual Pull / Push Actions + Timestamps */}
        <div className="mt-5 flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                Last Pull:{' '}
              </span>
              <strong className="tabular-nums">
                {formatShortTimestamp(syncStatus.lastPullAt)}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                Last Push:{' '}
              </span>
              <strong className="tabular-nums">
                {formatShortTimestamp(syncStatus.lastPushAt)}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void pullSync()}
              disabled={syncBusy !== null}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 sm:flex-initial"
            >
              {syncBusy === 'pull' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowDownToLine className="h-4 w-4" />
              )}
              Pull (Merge Only)
            </button>
            <button
              type="button"
              onClick={() => void pushSync()}
              disabled={syncBusy !== null}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-2xs transition hover:bg-indigo-500 active:scale-[0.98] disabled:opacity-50 sm:flex-initial"
            >
              {syncBusy === 'push' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUpFromLine className="h-4 w-4" />
              )}
              Push (Merge &amp; Upload)
            </button>
          </div>
        </div>

        {/* Sync Activity & Error Log */}
        {syncStatus.logs.length > 0 && (
          <div className="mt-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Recent Sync Log
            </h3>
            <ul className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950/50">
              {syncStatus.logs.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-3 border-b border-slate-200/60 pb-1.5 last:border-b-0 last:pb-0 dark:border-slate-800/70"
                >
                  <div className="min-w-0">
                    <span
                      className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        item.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {item.action}
                    </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {item.message}
                    </span>
                  </div>
                  <span className="shrink-0 tabular-nums text-[11px] text-slate-400">
                    {formatShortTimestamp(item.timestamp)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
