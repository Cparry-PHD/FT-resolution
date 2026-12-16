import type {
  GitHubSyncConfig,
  SyncLogEntry,
  SyncStatus,
  ThemePreference,
} from '../types/models';

const SYNC_CONFIG_KEY = 'pillars_github_sync_config';
const SYNC_STATUS_KEY = 'pillars_sync_status';
const THEME_KEY = 'pillars_theme';

export const DEFAULT_SYNC_CONFIG: GitHubSyncConfig = {
  owner: '',
  repo: '',
  branch: 'main',
  filePath: 'data.json',
  token: '',
};

export const DEFAULT_SYNC_STATUS: SyncStatus = {
  lastPullAt: null,
  lastPushAt: null,
  lastSyncedSha: null,
  hasUnsyncedChanges: false,
  logs: [],
};

export function loadSyncConfig(): GitHubSyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_SYNC_CONFIG };
    const parsed = JSON.parse(raw) as Partial<GitHubSyncConfig>;
    return {
      owner: typeof parsed.owner === 'string' ? parsed.owner : '',
      repo: typeof parsed.repo === 'string' ? parsed.repo : '',
      branch:
        typeof parsed.branch === 'string' && parsed.branch.trim()
          ? parsed.branch
          : 'main',
      filePath:
        typeof parsed.filePath === 'string' && parsed.filePath.trim()
          ? parsed.filePath
          : 'data.json',
      token: typeof parsed.token === 'string' ? parsed.token : '',
    };
  } catch {
    return { ...DEFAULT_SYNC_CONFIG };
  }
}

export function saveSyncConfig(config: GitHubSyncConfig): void {
  try {
    localStorage.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function isSyncConfigured(config: GitHubSyncConfig): boolean {
  return Boolean(
    config.owner.trim() &&
      config.repo.trim() &&
      config.branch.trim() &&
      config.filePath.trim() &&
      config.token.trim()
  );
}

export function loadSyncStatus(): SyncStatus {
  try {
    const raw = localStorage.getItem(SYNC_STATUS_KEY);
    if (!raw) return { ...DEFAULT_SYNC_STATUS };
    const parsed = JSON.parse(raw) as Partial<SyncStatus>;
    return {
      lastPullAt: typeof parsed.lastPullAt === 'string' ? parsed.lastPullAt : null,
      lastPushAt: typeof parsed.lastPushAt === 'string' ? parsed.lastPushAt : null,
      lastSyncedSha:
        typeof parsed.lastSyncedSha === 'string' ? parsed.lastSyncedSha : null,
      hasUnsyncedChanges: Boolean(parsed.hasUnsyncedChanges),
      logs: Array.isArray(parsed.logs)
        ? (parsed.logs.slice(0, 25) as SyncLogEntry[])
        : [],
    };
  } catch {
    return { ...DEFAULT_SYNC_STATUS };
  }
}

export function saveSyncStatus(status: SyncStatus): void {
  try {
    const trimmed: SyncStatus = {
      ...status,
      logs: status.logs.slice(0, 25),
    };
    localStorage.setItem(SYNC_STATUS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadThemePreference(): ThemePreference {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === 'light' || val === 'dark' || val === 'system') return val;
  } catch {
    // Ignore
  }
  return 'system';
}

export function saveThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Ignore
  }
}

export function applyTheme(pref: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = pref === 'dark' || (pref === 'system' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', isDark ? '#0f172a' : '#f8fafc');
  }
}
