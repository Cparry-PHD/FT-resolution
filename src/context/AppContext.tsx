import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AppView,
  GitHubSyncConfig,
  GoalsMap,
  LogEntry,
  Metric,
  SyncLogEntry,
  SyncStatus,
  ThemePreference,
} from '../types/models';
import { getLocalToday } from '../lib/dates';
import {
  getAllEntries,
  getAllGoalsMap,
  putEntry,
  putGoal,
  saveMergedStateToDb,
} from '../lib/db';
import {
  formatMetricValue,
  generateUUID,
  getReflectionEntryId,
  METRIC_META,
  roundDecimal,
} from '../lib/metrics';
import {
  mergeEntries,
  mergeGoals,
  pullFromGitHub,
  pushToGitHub,
  SyncError,
} from '../lib/sync';
import {
  createBackupJson,
  createEntriesCsv,
  parseBackupJson,
  triggerFileDownload,
} from '../lib/backup';
import {
  applyTheme,
  loadSyncConfig,
  loadSyncStatus,
  loadThemePreference,
  saveSyncConfig,
  saveSyncStatus,
  saveThemePreference,
} from '../lib/settings';
import { syncNativeHomeWidget } from '../lib/widgetBridge';

export interface ToastMessage {
  id: string;
  message: string;
  tone?: 'default' | 'success' | 'error';
  undoLabel?: string;
  onUndo?: () => Promise<void> | void;
}

interface AppContextValue {
  isLoading: boolean;
  entries: LogEntry[];
  goals: GoalsMap;
  today: string;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  theme: ThemePreference;
  setTheme: (pref: ThemePreference) => void;
  syncConfig: GitHubSyncConfig;
  setSyncConfig: (config: GitHubSyncConfig) => void;
  syncStatus: SyncStatus;
  syncBusy: 'pull' | 'push' | null;
  toast: ToastMessage | null;
  dismissToast: () => void;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  logNumericEntry: (
    metric: Metric,
    value: number,
    date?: string,
    note?: string
  ) => Promise<void>;
  toggleReflection: (
    date: string,
    completed: boolean,
    note?: string
  ) => Promise<void>;
  updateEntry: (
    id: string,
    patch: { date?: string; value?: number | boolean; note?: string }
  ) => Promise<void>;
  deleteEntry: (id: string) => Promise<void>;
  updateGoal: (metric: Metric, year: string, target: number) => Promise<void>;
  pullSync: () => Promise<void>;
  pushSync: () => Promise<void>;
  exportJson: () => void;
  exportCsv: () => void;
  importJson: (text: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [goals, setGoals] = useState<GoalsMap>({});
  const [today, setToday] = useState<string>(() => getLocalToday());
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalToday());
  const [activeView, setActiveView] = useState<AppView>('today');
  const [theme, setThemeState] = useState<ThemePreference>(() =>
    loadThemePreference()
  );
  const [syncConfig, setSyncConfigState] = useState<GitHubSyncConfig>(() =>
    loadSyncConfig()
  );
  const [syncStatus, setSyncStatusState] = useState<SyncStatus>(() =>
    loadSyncStatus()
  );
  const [syncBusy, setSyncBusy] = useState<'pull' | 'push' | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Keep refs to latest entries & goals for sync/undo callbacks
  const entriesRef = useRef<LogEntry[]>(entries);
  entriesRef.current = entries;
  const goalsRef = useRef<GoalsMap>(goals);
  goalsRef.current = goals;
  const syncStatusRef = useRef<SyncStatus>(syncStatus);
  syncStatusRef.current = syncStatus;

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback(
    (next: Omit<ToastMessage, 'id'>) => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      const id = generateUUID();
      setToast({ ...next, id });
      const duration = next.onUndo ? 6000 : 3800;
      toastTimerRef.current = window.setTimeout(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
        toastTimerRef.current = null;
      }, duration);
    },
    []
  );

  // Load initial local data from IndexedDB only (strictly no auto-sync!)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loadedEntries, loadedGoals] = await Promise.all([
          getAllEntries(),
          getAllGoalsMap(),
        ]);
        if (!cancelled) {
          setEntries(loadedEntries);
          setGoals(loadedGoals);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep local "today" fresh across midnight without triggering any sync
  useEffect(() => {
    const checkDate = () => {
      const current = getLocalToday();
      setToday((prev) => {
        if (prev !== current) {
          setSelectedDate((sel) => (sel === prev ? current : sel));
          return current;
        }
        return prev;
      });
    };
    const interval = window.setInterval(checkDate, 60_000);
    window.addEventListener('focus', checkDate);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', checkDate);
    };
  }, []);

  // Theme application & system listener
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => applyTheme('system');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [theme]);

  // Keep Android Homescreen Widget in sync whenever entries, goals, or date change
  useEffect(() => {
    if (isLoading) return;
    syncNativeHomeWidget(entries, goals, today);
  }, [isLoading, entries, goals, today]);

  const setTheme = useCallback((pref: ThemePreference) => {
    setThemeState(pref);
    saveThemePreference(pref);
    applyTheme(pref);
  }, []);

  const setSyncConfig = useCallback((config: GitHubSyncConfig) => {
    setSyncConfigState(config);
    saveSyncConfig(config);
  }, []);

  const updateSyncStatus = useCallback(
    (updater: (prev: SyncStatus) => SyncStatus) => {
      setSyncStatusState((prev) => {
        const next = updater(prev);
        saveSyncStatus(next);
        return next;
      });
    },
    []
  );

  const markDirty = useCallback(() => {
    updateSyncStatus((prev) =>
      prev.hasUnsyncedChanges ? prev : { ...prev, hasUnsyncedChanges: true }
    );
  }, [updateSyncStatus]);

  const logNumericEntry = useCallback(
    async (metric: Metric, rawValue: number, date?: string, note?: string) => {
      const meta = METRIC_META[metric];
      if (meta.valueType === 'boolean') return;
      if (!Number.isFinite(rawValue) || rawValue <= 0) return;

      const normalizedValue =
        meta.valueType === 'decimal'
          ? roundDecimal(rawValue, 2)
          : Math.round(rawValue);

      const entry: LogEntry = {
        id: generateUUID(),
        date: date ?? selectedDate,
        pillar: meta.pillar,
        metric,
        value: normalizedValue,
        note: note?.trim() ? note.trim() : undefined,
        updatedAt: new Date().toISOString(),
        deleted: false,
      };

      await putEntry(entry);
      setEntries((prev) => [entry, ...prev]);
      markDirty();

      showToast({
        message: `Logged +${formatMetricValue(metric, normalizedValue)} (${meta.shortLabel})`,
        tone: 'success',
        undoLabel: 'Undo',
        onUndo: async () => {
          const tombstone: LogEntry = {
            ...entry,
            deleted: true,
            updatedAt: new Date().toISOString(),
          };
          await putEntry(tombstone);
          setEntries((prev) =>
            prev.map((item) => (item.id === entry.id ? tombstone : item))
          );
          markDirty();
          dismissToast();
        },
      });
    },
    [selectedDate, markDirty, showToast, dismissToast]
  );

  const toggleReflection = useCallback(
    async (date: string, completed: boolean, note?: string) => {
      const deterministicId = getReflectionEntryId(date);
      const existing = entriesRef.current.find(
        (e) =>
          e.id === deterministicId ||
          (!e.deleted && e.metric === 'reflection_meditation' && e.date === date)
      );
      const targetId = existing?.id ?? deterministicId;
      const previousSnapshot = existing ? { ...existing } : null;

      const updated: LogEntry = {
        id: targetId,
        date,
        pillar: 'spiritual',
        metric: 'reflection_meditation',
        value: completed,
        note:
          note !== undefined
            ? note.trim() || undefined
            : existing?.note,
        updatedAt: new Date().toISOString(),
        deleted: false,
      };

      await putEntry(updated);
      setEntries((prev) => {
        const idx = prev.findIndex((item) => item.id === targetId);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = updated;
          return copy;
        }
        return [updated, ...prev];
      });
      markDirty();

      showToast({
        message: completed
          ? 'Reflection & Meditation marked complete'
          : 'Reflection & Meditation unchecked',
        tone: 'default',
        undoLabel: 'Undo',
        onUndo: async () => {
          const reverted: LogEntry = previousSnapshot
            ? {
                ...previousSnapshot,
                updatedAt: new Date().toISOString(),
              }
            : {
                ...updated,
                value: !completed,
                deleted: true,
                updatedAt: new Date().toISOString(),
              };
          await putEntry(reverted);
          setEntries((prev) =>
            prev.map((item) => (item.id === targetId ? reverted : item))
          );
          markDirty();
          dismissToast();
        },
      });
    },
    [markDirty, showToast, dismissToast]
  );

  const updateEntry = useCallback(
    async (
      id: string,
      patch: { date?: string; value?: number | boolean; note?: string }
    ) => {
      const existing = entriesRef.current.find((e) => e.id === id);
      if (!existing) return;

      const meta = METRIC_META[existing.metric];
      let nextValue = patch.value !== undefined ? patch.value : existing.value;
      if (typeof nextValue === 'number') {
        nextValue =
          meta.valueType === 'decimal'
            ? roundDecimal(nextValue, 2)
            : Math.round(nextValue);
      }

      const updated: LogEntry = {
        ...existing,
        date: patch.date ?? existing.date,
        value: nextValue,
        note:
          patch.note !== undefined
            ? patch.note.trim() || undefined
            : existing.note,
        updatedAt: new Date().toISOString(),
      };

      await putEntry(updated);
      setEntries((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
      markDirty();
      showToast({ message: 'Entry updated', tone: 'success' });
    },
    [markDirty, showToast]
  );

  const deleteEntry = useCallback(
    async (id: string) => {
      const existing = entriesRef.current.find((e) => e.id === id);
      if (!existing || existing.deleted) return;

      const tombstone: LogEntry = {
        ...existing,
        deleted: true,
        updatedAt: new Date().toISOString(),
      };

      await putEntry(tombstone);
      setEntries((prev) =>
        prev.map((item) => (item.id === id ? tombstone : item))
      );
      markDirty();

      showToast({
        message: `Deleted ${METRIC_META[existing.metric].shortLabel} entry`,
        tone: 'default',
        undoLabel: 'Undo',
        onUndo: async () => {
          const restored: LogEntry = {
            ...existing,
            deleted: false,
            updatedAt: new Date().toISOString(),
          };
          await putEntry(restored);
          setEntries((prev) =>
            prev.map((item) => (item.id === id ? restored : item))
          );
          markDirty();
          dismissToast();
        },
      });
    },
    [markDirty, showToast, dismissToast]
  );

  const updateGoal = useCallback(
    async (metric: Metric, year: string, target: number) => {
      if (!Number.isFinite(target) || target <= 0) return;
      const meta = METRIC_META[metric];
      const normalized =
        meta.valueType === 'decimal'
          ? roundDecimal(target, 2)
          : Math.round(target);
      const updatedAt = new Date().toISOString();

      await putGoal(metric, year, normalized, updatedAt);
      setGoals((prev) => ({
        ...prev,
        [metric]: {
          ...(prev[metric] ?? {}),
          [year]: { target: normalized, updatedAt },
        },
      }));
      markDirty();
    },
    [markDirty]
  );

  const appendSyncLog = useCallback(
    (
      action: 'pull' | 'push',
      status: 'success' | 'error',
      message: string,
      extra?: Partial<SyncStatus>
    ) => {
      const logEntry: SyncLogEntry = {
        id: generateUUID(),
        timestamp: new Date().toISOString(),
        action,
        status,
        message,
      };
      updateSyncStatus((prev) => ({
        ...prev,
        ...extra,
        logs: [logEntry, ...prev.logs].slice(0, 25),
      }));
    },
    [updateSyncStatus]
  );

  const pullSync = useCallback(async () => {
    if (syncBusy) return;
    setSyncBusy('pull');
    try {
      const result = await pullFromGitHub(syncConfig, {
        entries: entriesRef.current,
        goals: goalsRef.current,
      });
      await saveMergedStateToDb(result.mergedEntries, result.mergedGoals);
      setEntries(result.mergedEntries);
      setGoals(result.mergedGoals);

      const nowIso = new Date().toISOString();
      const msg = `Pulled & merged ${result.remoteEntryCount} remote records`;
      appendSyncLog('pull', 'success', msg, {
        lastPullAt: nowIso,
        lastSyncedSha: result.sha,
        // Preserve unsynced badge if local changes already existed before pull
        hasUnsyncedChanges: syncStatusRef.current.hasUnsyncedChanges,
      });
      showToast({ message: msg, tone: 'success' });
    } catch (err) {
      const msg =
        err instanceof SyncError || err instanceof Error
          ? err.message
          : 'Pull failed';
      appendSyncLog('pull', 'error', msg);
      showToast({ message: msg, tone: 'error' });
    } finally {
      setSyncBusy(null);
    }
  }, [syncBusy, syncConfig, appendSyncLog, showToast]);

  const pushSync = useCallback(async () => {
    if (syncBusy) return;
    setSyncBusy('push');
    try {
      const result = await pushToGitHub(syncConfig, {
        entries: entriesRef.current,
        goals: goalsRef.current,
      });
      await saveMergedStateToDb(result.mergedEntries, result.mergedGoals);
      setEntries(result.mergedEntries);
      setGoals(result.mergedGoals);

      const nowIso = new Date().toISOString();
      const note = result.createdNewFile
        ? 'Created remote data.json and pushed local data'
        : result.retriedConflict
          ? 'Resolved 409 conflict and pushed merged data'
          : 'Merged with remote and pushed successfully';
      appendSyncLog('push', 'success', note, {
        lastPushAt: nowIso,
        lastSyncedSha: result.sha,
        hasUnsyncedChanges: false,
      });
      showToast({ message: note, tone: 'success' });
    } catch (err) {
      const msg =
        err instanceof SyncError || err instanceof Error
          ? err.message
          : 'Push failed';
      appendSyncLog('push', 'error', msg);
      showToast({ message: msg, tone: 'error' });
    } finally {
      setSyncBusy(null);
    }
  }, [syncBusy, syncConfig, appendSyncLog, showToast]);

  const exportJson = useCallback(() => {
    const content = createBackupJson(entriesRef.current, goalsRef.current);
    triggerFileDownload(
      `pillars-backup-${getLocalToday()}.json`,
      content,
      'application/json'
    );
    showToast({ message: 'Exported JSON backup', tone: 'success' });
  }, [showToast]);

  const exportCsv = useCallback(() => {
    const content = createEntriesCsv(entriesRef.current);
    triggerFileDownload(
      `pillars-entries-${getLocalToday()}.csv`,
      content,
      'text/csv;charset=utf-8'
    );
    showToast({ message: 'Exported CSV log', tone: 'success' });
  }, [showToast]);

  const importJson = useCallback(
    async (text: string) => {
      const parsed = parseBackupJson(text);
      const mergedEntries = mergeEntries(entriesRef.current, parsed.entries);
      const mergedGoals = mergeGoals(goalsRef.current, parsed.goals);
      await saveMergedStateToDb(mergedEntries, mergedGoals);
      setEntries(mergedEntries);
      setGoals(mergedGoals);
      markDirty();
      showToast({
        message: `Imported & merged ${parsed.entries.length} entries`,
        tone: 'success',
      });
    },
    [markDirty, showToast]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      isLoading,
      entries,
      goals,
      today,
      selectedDate,
      setSelectedDate,
      activeView,
      setActiveView,
      theme,
      setTheme,
      syncConfig,
      setSyncConfig,
      syncStatus,
      syncBusy,
      toast,
      dismissToast,
      showToast,
      logNumericEntry,
      toggleReflection,
      updateEntry,
      deleteEntry,
      updateGoal,
      pullSync,
      pushSync,
      exportJson,
      exportCsv,
      importJson,
    }),
    [
      isLoading,
      entries,
      goals,
      today,
      selectedDate,
      activeView,
      theme,
      setTheme,
      syncConfig,
      setSyncConfig,
      syncStatus,
      syncBusy,
      toast,
      dismissToast,
      showToast,
      logNumericEntry,
      toggleReflection,
      updateEntry,
      deleteEntry,
      updateGoal,
      pullSync,
      pushSync,
      exportJson,
      exportCsv,
      importJson,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
