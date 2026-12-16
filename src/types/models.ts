export type Pillar = 'physical' | 'mental' | 'spiritual';

export type Metric =
  | 'pushups'
  | 'miles_ran'
  | 'books_read'
  | 'papers_read'
  | 'scripture_study'
  | 'reflection_meditation';

export interface LogEntry {
  id: string;
  date: string; // Local YYYY-MM-DD
  pillar: Pillar;
  metric: Metric;
  value: number | boolean;
  note?: string;
  updatedAt: string; // ISO-8601 UTC timestamp
  deleted: boolean;
}

export interface GoalRecord {
  target: number;
  updatedAt: string; // ISO-8601 UTC timestamp
}

export type GoalsMap = Partial<Record<Metric, Record<string, GoalRecord>>>;

export interface SyncDataFile {
  schemaVersion: 1;
  exportedAt: string;
  entries: LogEntry[];
  goals: GoalsMap;
}

export interface GitHubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  token: string;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  action: 'pull' | 'push';
  status: 'success' | 'error';
  message: string;
}

export interface SyncStatus {
  lastPullAt: string | null;
  lastPushAt: string | null;
  lastSyncedSha: string | null;
  hasUnsyncedChanges: boolean;
  logs: SyncLogEntry[];
}

export type ThemePreference = 'system' | 'light' | 'dark';

export type AppView = 'today' | 'progress' | 'history' | 'settings';
