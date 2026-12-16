import { ArrowDownToLine, ArrowUpFromLine, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isSyncConfigured } from '../lib/settings';
import { formatShortTimestamp } from '../lib/dates';

interface SyncControlsProps {
  compact?: boolean;
}

export function SyncControls({ compact = false }: SyncControlsProps) {
  const { syncConfig, syncStatus, syncBusy, pullSync, pushSync, setActiveView } =
    useApp();

  const configured = isSyncConfigured(syncConfig);

  const handleClick = (action: 'pull' | 'push') => {
    if (!configured) {
      setActiveView('settings');
      return;
    }
    if (action === 'pull') {
      void pullSync();
    } else {
      void pushSync();
    }
  };

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        {syncStatus.hasUnsyncedChanges && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300"
            title="Local changes have not been pushed yet"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            <span className="hidden xs:inline">Unsynced</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => handleClick('pull')}
          disabled={syncBusy !== null}
          title={
            configured
              ? `Pull from GitHub (Last pull: ${formatShortTimestamp(syncStatus.lastPullAt)})`
              : 'Configure GitHub sync in Settings'
          }
          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {syncBusy === 'pull' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArrowDownToLine className="h-3.5 w-3.5" />
          )}
          <span>Pull</span>
        </button>
        <button
          type="button"
          onClick={() => handleClick('push')}
          disabled={syncBusy !== null}
          title={
            configured
              ? `Push to GitHub (Last push: ${formatShortTimestamp(syncStatus.lastPushAt)})`
              : 'Configure GitHub sync in Settings'
          }
          className={`relative inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium shadow-xs transition active:scale-[0.98] disabled:opacity-50 ${
            syncStatus.hasUnsyncedChanges
              ? 'border-indigo-500/40 bg-indigo-600 text-white hover:bg-indigo-500 dark:border-indigo-400/30 dark:bg-indigo-500 dark:hover:bg-indigo-400'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          {syncBusy === 'push' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArrowUpFromLine className="h-3.5 w-3.5" />
          )}
          <span>Push</span>
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Manual Sync
        </span>
        {syncStatus.hasUnsyncedChanges ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Unsynced
          </span>
        ) : (
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            {syncStatus.lastPushAt || syncStatus.lastPullAt ? 'Up to date' : 'Local'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleClick('pull')}
          disabled={syncBusy !== null}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {syncBusy === 'pull' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArrowDownToLine className="h-3.5 w-3.5" />
          )}
          Pull
        </button>
        <button
          type="button"
          onClick={() => handleClick('push')}
          disabled={syncBusy !== null}
          className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-xs transition active:scale-[0.98] disabled:opacity-50 ${
            syncStatus.hasUnsyncedChanges
              ? 'border-indigo-500/40 bg-indigo-600 text-white hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          {syncBusy === 'push' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArrowUpFromLine className="h-3.5 w-3.5" />
          )}
          Push
        </button>
      </div>

      <div className="mt-2.5 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex justify-between">
          <span>Last pull</span>
          <span className="tabular-nums">
            {formatShortTimestamp(syncStatus.lastPullAt)}
          </span>
        </div>
        <div className="flex justify-between">
          <span>Last push</span>
          <span className="tabular-nums">
            {formatShortTimestamp(syncStatus.lastPushAt)}
          </span>
        </div>
      </div>

      {!configured && (
        <button
          type="button"
          onClick={() => setActiveView('settings')}
          className="mt-2 w-full text-left text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Configure GitHub repo →
        </button>
      )}
    </div>
  );
}
