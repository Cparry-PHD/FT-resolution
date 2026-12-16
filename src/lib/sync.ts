import type {
  GitHubSyncConfig,
  GoalsMap,
  LogEntry,
  Metric,
  Pillar,
  SyncDataFile,
} from '../types/models';

export class SyncError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'SyncError';
    this.status = status;
  }
}

const VALID_PILLARS = new Set<Pillar>(['physical', 'mental', 'spiritual']);
const VALID_METRICS = new Set<Metric>([
  'pushups',
  'miles_ran',
  'books_read',
  'papers_read',
  'scripture_study',
  'reflection_meditation',
]);

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUtf8(b64: string): string {
  const cleaned = b64.replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function compareIsoTimestamps(a: string, b: string): number {
  const ta = Date.parse(a);
  const tb = Date.parse(b);
  if (!Number.isNaN(ta) && !Number.isNaN(tb) && ta !== tb) {
    return ta - tb;
  }
  if (a === b) return 0;
  return a > b ? 1 : -1;
}

/**
 * Last-Write-Wins merge of log entries by `id`, honoring `deleted: true` tombstones.
 */
export function mergeEntries(
  local: LogEntry[],
  remote: LogEntry[]
): LogEntry[] {
  const map = new Map<string, LogEntry>();

  for (const entry of local) {
    map.set(entry.id, entry);
  }

  for (const remoteEntry of remote) {
    const localEntry = map.get(remoteEntry.id);
    if (!localEntry) {
      map.set(remoteEntry.id, remoteEntry);
      continue;
    }

    const cmp = compareIsoTimestamps(
      remoteEntry.updatedAt,
      localEntry.updatedAt
    );
    if (cmp > 0) {
      map.set(remoteEntry.id, remoteEntry);
    } else if (cmp === 0 && remoteEntry.deleted && !localEntry.deleted) {
      // Deterministic tie-breaker: honor tombstone if timestamps are identical
      map.set(remoteEntry.id, remoteEntry);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return compareIsoTimestamps(b.updatedAt, a.updatedAt);
  });
}

/**
 * Last-Write-Wins merge of goals keyed by metric and year.
 */
export function mergeGoals(local: GoalsMap, remote: GoalsMap): GoalsMap {
  const merged: GoalsMap = {};

  const allMetrics = new Set<Metric>([
    ...(Object.keys(local) as Metric[]),
    ...(Object.keys(remote) as Metric[]),
  ]);

  for (const metric of allMetrics) {
    const localYears = local[metric] ?? {};
    const remoteYears = remote[metric] ?? {};
    const allYears = new Set<string>([
      ...Object.keys(localYears),
      ...Object.keys(remoteYears),
    ]);
    const yearResult: Record<string, { target: number; updatedAt: string }> = {};

    for (const year of allYears) {
      const l = localYears[year];
      const r = remoteYears[year];
      if (!l && r) {
        yearResult[year] = { ...r };
      } else if (l && !r) {
        yearResult[year] = { ...l };
      } else if (l && r) {
        yearResult[year] =
          compareIsoTimestamps(r.updatedAt, l.updatedAt) > 0
            ? { ...r }
            : { ...l };
      }
    }

    if (Object.keys(yearResult).length > 0) {
      merged[metric] = yearResult;
    }
  }

  return merged;
}

export function validateSyncDataFile(raw: unknown): SyncDataFile {
  if (!raw || typeof raw !== 'object') {
    throw new SyncError('Invalid data.json format: expected a JSON object.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.entries)) {
    throw new SyncError('Invalid data.json format: "entries" must be an array.');
  }

  const entries: LogEntry[] = [];
  for (const item of obj.entries) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.id !== 'string' ||
      typeof rec.date !== 'string' ||
      typeof rec.pillar !== 'string' ||
      !VALID_PILLARS.has(rec.pillar as Pillar) ||
      typeof rec.metric !== 'string' ||
      !VALID_METRICS.has(rec.metric as Metric) ||
      (typeof rec.value !== 'number' && typeof rec.value !== 'boolean') ||
      typeof rec.updatedAt !== 'string'
    ) {
      continue;
    }
    entries.push({
      id: rec.id,
      date: rec.date,
      pillar: rec.pillar as Pillar,
      metric: rec.metric as Metric,
      value: rec.value,
      note: typeof rec.note === 'string' && rec.note.length > 0 ? rec.note : undefined,
      updatedAt: rec.updatedAt,
      deleted: Boolean(rec.deleted),
    });
  }

  const goals: GoalsMap = {};
  if (obj.goals && typeof obj.goals === 'object' && !Array.isArray(obj.goals)) {
    for (const [metric, yearMap] of Object.entries(
      obj.goals as Record<string, unknown>
    )) {
      if (!VALID_METRICS.has(metric as Metric)) continue;
      if (!yearMap || typeof yearMap !== 'object' || Array.isArray(yearMap)) {
        continue;
      }
      const validYears: Record<string, { target: number; updatedAt: string }> = {};
      for (const [year, goalRec] of Object.entries(
        yearMap as Record<string, unknown>
      )) {
        if (!goalRec || typeof goalRec !== 'object') continue;
        const gr = goalRec as Record<string, unknown>;
        if (
          typeof gr.target === 'number' &&
          Number.isFinite(gr.target) &&
          gr.target > 0 &&
          typeof gr.updatedAt === 'string'
        ) {
          validYears[year] = {
            target: gr.target,
            updatedAt: gr.updatedAt,
          };
        }
      }
      if (Object.keys(validYears).length > 0) {
        goals[metric as Metric] = validYears;
      }
    }
  }

  return {
    schemaVersion: 1,
    exportedAt:
      typeof obj.exportedAt === 'string'
        ? obj.exportedAt
        : new Date().toISOString(),
    entries,
    goals,
  };
}

export function serializeSyncDataFile(
  entries: LogEntry[],
  goals: GoalsMap
): string {
  const payload: SyncDataFile = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    entries,
    goals,
  };
  return JSON.stringify(payload, null, 2) + '\n';
}

function validateConfig(config: GitHubSyncConfig): void {
  if (!config.owner.trim() || !config.repo.trim()) {
    throw new SyncError('Configure GitHub owner and repository in Settings first.');
  }
  if (!config.branch.trim() || !config.filePath.trim()) {
    throw new SyncError('Configure branch and file path (e.g., data.json) in Settings.');
  }
  if (!config.token.trim()) {
    throw new SyncError('Enter a fine-grained GitHub Personal Access Token in Settings.');
  }
}

function buildContentsUrl(config: GitHubSyncConfig, withRef: boolean): string {
  const cleanPath = config.filePath
    .trim()
    .replace(/^\/+/, '')
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  const base = `https://api.github.com/repos/${encodeURIComponent(config.owner.trim())}/${encodeURIComponent(config.repo.trim())}/contents/${cleanPath}`;
  return withRef ? `${base}?ref=${encodeURIComponent(config.branch.trim())}` : base;
}

function buildHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token.trim()}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

interface RemoteFetchResult {
  exists: boolean;
  sha: string | null;
  data: SyncDataFile | null;
}

async function fetchRemoteFile(
  config: GitHubSyncConfig,
  fetchImpl: typeof fetch
): Promise<RemoteFetchResult> {
  const url = buildContentsUrl(config, true);
  let res: Response;
  try {
    res = await fetchImpl(url, {
      method: 'GET',
      headers: buildHeaders(config.token),
      cache: 'no-store',
    });
  } catch (err) {
    throw new SyncError(
      `Network error reaching GitHub: ${err instanceof Error ? err.message : 'offline or unreachable'}`
    );
  }

  if (res.status === 404) {
    return { exists: false, sha: null, data: null };
  }

  if (res.status === 401) {
    throw new SyncError('GitHub authentication failed (401). Check your PAT.', 401);
  }
  if (res.status === 403) {
    throw new SyncError(
      'GitHub access denied (403). Ensure your PAT has "Contents: Read and write" permission on this repo.',
      403
    );
  }
  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    throw new SyncError(
      `GitHub GET failed (${res.status}): ${bodyText.slice(0, 160) || res.statusText}`,
      res.status
    );
  }

  const json = (await res.json()) as {
    sha?: string;
    content?: string;
    encoding?: string;
    download_url?: string;
  };

  if (!json.content) {
    throw new SyncError('Remote file response did not include content.');
  }

  let parsed: unknown;
  try {
    const decoded = base64ToUtf8(json.content);
    parsed = JSON.parse(decoded);
  } catch (err) {
    throw new SyncError(
      `Failed to parse remote JSON: ${err instanceof Error ? err.message : 'invalid JSON'}`
    );
  }

  return {
    exists: true,
    sha: json.sha ?? null,
    data: validateSyncDataFile(parsed),
  };
}

export interface PullResult {
  mergedEntries: LogEntry[];
  mergedGoals: GoalsMap;
  sha: string | null;
  remoteEntryCount: number;
}

/**
 * Manual Pull: fetches remote data.json and merges into local data without writing to GitHub.
 */
export async function pullFromGitHub(
  config: GitHubSyncConfig,
  localState: { entries: LogEntry[]; goals: GoalsMap },
  fetchImpl: typeof fetch = fetch
): Promise<PullResult> {
  validateConfig(config);
  const remote = await fetchRemoteFile(config, fetchImpl);
  if (!remote.exists || !remote.data) {
    throw new SyncError(
      `Remote file "${config.filePath}" not found on branch "${config.branch}". Tap Push first to initialize it.`,
      404
    );
  }

  const mergedEntries = mergeEntries(localState.entries, remote.data.entries);
  const mergedGoals = mergeGoals(localState.goals, remote.data.goals);

  return {
    mergedEntries,
    mergedGoals,
    sha: remote.sha,
    remoteEntryCount: remote.data.entries.length,
  };
}

export interface PushResult {
  mergedEntries: LogEntry[];
  mergedGoals: GoalsMap;
  sha: string | null;
  retriedConflict: boolean;
  createdNewFile: boolean;
}

/**
 * Manual Push: fetches & merges remote data.json first, then PUTs merged payload.
 * If PUT returns HTTP 409 (stale sha), re-fetches, re-merges, and retries once.
 */
export async function pushToGitHub(
  config: GitHubSyncConfig,
  localState: { entries: LogEntry[]; goals: GoalsMap },
  fetchImpl: typeof fetch = fetch
): Promise<PushResult> {
  validateConfig(config);

  const attemptPut = async (
    entriesToMerge: LogEntry[],
    goalsToMerge: GoalsMap
  ): Promise<{
    ok: boolean;
    status: number;
    errorText?: string;
    newSha: string | null;
    mergedEntries: LogEntry[];
    mergedGoals: GoalsMap;
    createdNewFile: boolean;
  }> => {
    const remote = await fetchRemoteFile(config, fetchImpl);
    const mergedEntries = remote.data
      ? mergeEntries(entriesToMerge, remote.data.entries)
      : mergeEntries(entriesToMerge, []);
    const mergedGoals = remote.data
      ? mergeGoals(goalsToMerge, remote.data.goals)
      : mergeGoals(goalsToMerge, {});

    const contentStr = serializeSyncDataFile(mergedEntries, mergedGoals);
    const body: Record<string, unknown> = {
      message: `Sync goal tracker data (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`,
      content: utf8ToBase64(contentStr),
      branch: config.branch.trim(),
    };
    if (remote.sha) {
      body.sha = remote.sha;
    }

    let putRes: Response;
    try {
      putRes = await fetchImpl(buildContentsUrl(config, false), {
        method: 'PUT',
        headers: {
          ...buildHeaders(config.token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        cache: 'no-store',
      });
    } catch (err) {
      throw new SyncError(
        `Network error pushing to GitHub: ${err instanceof Error ? err.message : 'offline or unreachable'}`
      );
    }

    if (putRes.ok) {
      const respJson = (await putRes.json().catch(() => ({}))) as {
        content?: { sha?: string };
      };
      return {
        ok: true,
        status: putRes.status,
        newSha: respJson.content?.sha ?? remote.sha,
        mergedEntries,
        mergedGoals,
        createdNewFile: !remote.exists,
      };
    }

    const errorText = await putRes.text().catch(() => putRes.statusText);
    return {
      ok: false,
      status: putRes.status,
      errorText,
      newSha: null,
      mergedEntries,
      mergedGoals,
      createdNewFile: !remote.exists,
    };
  };

  const first = await attemptPut(localState.entries, localState.goals);
  if (first.ok) {
    return {
      mergedEntries: first.mergedEntries,
      mergedGoals: first.mergedGoals,
      sha: first.newSha,
      retriedConflict: false,
      createdNewFile: first.createdNewFile,
    };
  }

  if (first.status === 409) {
    // Re-fetch, re-merge, and retry once
    const retry = await attemptPut(first.mergedEntries, first.mergedGoals);
    if (retry.ok) {
      return {
        mergedEntries: retry.mergedEntries,
        mergedGoals: retry.mergedGoals,
        sha: retry.newSha,
        retriedConflict: true,
        createdNewFile: retry.createdNewFile,
      };
    }
    throw new SyncError(
      `GitHub sync conflict persisted after retry (${retry.status}). Try Pull first, then Push again.`,
      retry.status
    );
  }

  if (first.status === 401) {
    throw new SyncError('GitHub authentication failed (401). Check your PAT.', 401);
  }
  if (first.status === 403) {
    throw new SyncError(
      'GitHub push forbidden (403). Ensure your PAT has "Contents: Read and write" on this repo.',
      403
    );
  }
  if (first.status === 404) {
    throw new SyncError(
      'Repository or branch not found (404). Verify owner, repo, and branch in Settings.',
      404
    );
  }

  throw new SyncError(
    `GitHub PUT failed (${first.status}): ${(first.errorText ?? '').slice(0, 160)}`,
    first.status
  );
}
