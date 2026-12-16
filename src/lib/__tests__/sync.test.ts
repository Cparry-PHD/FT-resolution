import { describe, expect, it, vi } from 'vitest';
import type { GitHubSyncConfig, GoalsMap, LogEntry } from '../../types/models';
import {
  base64ToUtf8,
  mergeEntries,
  mergeGoals,
  pullFromGitHub,
  pushToGitHub,
  serializeSyncDataFile,
  utf8ToBase64,
} from '../sync';
import { createBackupJson, createEntriesCsv, parseBackupJson } from '../backup';

const MOCK_CONFIG: GitHubSyncConfig = {
  owner: 'test-user',
  repo: 'private-data',
  branch: 'main',
  filePath: 'data.json',
  token: 'github_pat_secret_123',
};

function makeResponse(status: number, body: unknown): Response {
  return new Response(
    typeof body === 'string' ? body : JSON.stringify(body),
    {
      status,
      headers: { 'Content-Type': 'application/json' },
    }
  );
}

describe('sync merge, GitHub manual Pull/Push, 409 retry, and backup I/O', () => {
  it('round-trips UTF-8 text (accents, em-dash, emoji) through base64', () => {
    const original = 'Les Misérables — Victor Hugo 📚✨';
    expect(base64ToUtf8(utf8ToBase64(original))).toBe(original);
  });

  it('merges entries by id keeping newest updatedAt and honoring deleted tombstones', () => {
    const local: LogEntry[] = [
      {
        id: '1',
        date: '2026-12-16',
        pillar: 'physical',
        metric: 'pushups',
        value: 20,
        updatedAt: '2026-12-16T10:00:00.000Z',
        deleted: false,
      },
      {
        id: '2',
        date: '2026-12-16',
        pillar: 'mental',
        metric: 'books_read',
        value: 1,
        note: 'Deep Work',
        updatedAt: '2026-12-16T12:00:00.000Z',
        deleted: true, // local delete is newer
      },
      {
        id: 'local-only',
        date: '2026-12-15',
        pillar: 'physical',
        metric: 'miles_ran',
        value: 3.1,
        updatedAt: '2026-12-15T18:00:00.000Z',
        deleted: false,
      },
    ];

    const remote: LogEntry[] = [
      {
        id: '1',
        date: '2026-12-16',
        pillar: 'physical',
        metric: 'pushups',
        value: 50, // remote edit is newer
        updatedAt: '2026-12-16T11:00:00.000Z',
        deleted: false,
      },
      {
        id: '2',
        date: '2026-12-16',
        pillar: 'mental',
        metric: 'books_read',
        value: 1,
        note: 'Deep Work',
        updatedAt: '2026-12-16T09:00:00.000Z',
        deleted: false,
      },
      {
        id: 'remote-only',
        date: '2026-12-16',
        pillar: 'spiritual',
        metric: 'scripture_study',
        value: 30,
        updatedAt: '2026-12-16T08:00:00.000Z',
        deleted: false,
      },
    ];

    const merged = mergeEntries(local, remote);
    const byId = new Map(merged.map((e) => [e.id, e]));
    expect(merged).toHaveLength(4);
    expect(byId.get('1')?.value).toBe(50);
    expect(byId.get('2')?.deleted).toBe(true);
    expect(byId.get('local-only')?.value).toBe(3.1);
    expect(byId.get('remote-only')?.value).toBe(30);
  });

  it('merges goals keyed by metric and year using newest updatedAt', () => {
    const local: GoalsMap = {
      pushups: { '2026': { target: 12000, updatedAt: '2026-12-16T12:00:00.000Z' } },
      miles_ran: { '2026': { target: 400, updatedAt: '2026-12-15T10:00:00.000Z' } },
    };
    const remote: GoalsMap = {
      pushups: { '2026': { target: 10000, updatedAt: '2026-12-14T10:00:00.000Z' } },
      miles_ran: { '2026': { target: 600, updatedAt: '2026-12-16T14:00:00.000Z' } },
    };
    const merged = mergeGoals(local, remote);
    expect(merged.pushups?.['2026']?.target).toBe(12000);
    expect(merged.miles_ran?.['2026']?.target).toBe(600);
  });

  it('Pull fetches and merges without ever writing to GitHub', async () => {
    const remoteEntry: LogEntry = {
      id: 'r1',
      date: '2026-12-16',
      pillar: 'physical',
      metric: 'pushups',
      value: 50,
      updatedAt: '2026-12-16T09:00:00.000Z',
      deleted: false,
    };
    const remoteContent = utf8ToBase64(serializeSyncDataFile([remoteEntry], {}));

    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      expect(init?.method).toBe('GET');
      return makeResponse(200, { sha: 'sha-1', content: remoteContent });
    });

    const result = await pullFromGitHub(
      MOCK_CONFIG,
      { entries: [], goals: {} },
      fetchMock as unknown as typeof fetch
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(result.mergedEntries).toHaveLength(1);
    expect(result.mergedEntries[0].id).toBe('r1');
    expect(result.sha).toBe('sha-1');
  });

  it('Push merges remote edits first and retries once on HTTP 409 stale sha', async () => {
    const localEntry: LogEntry = {
      id: 'local-1',
      date: '2026-12-16',
      pillar: 'physical',
      metric: 'pushups',
      value: 20,
      updatedAt: '2026-12-16T10:00:00.000Z',
      deleted: false,
    };
    const remoteV1: LogEntry = {
      id: 'tablet-1',
      date: '2026-12-16',
      pillar: 'mental',
      metric: 'books_read',
      value: 1,
      note: 'Atomic Habits',
      updatedAt: '2026-12-16T09:30:00.000Z',
      deleted: false,
    };
    const remoteV2: LogEntry = {
      id: 'tablet-2',
      date: '2026-12-16',
      pillar: 'spiritual',
      metric: 'scripture_study',
      value: 30,
      updatedAt: '2026-12-16T10:05:00.000Z',
      deleted: false,
    };

    let getCount = 0;
    let putCount = 0;
    const putPayloads: { entries: LogEntry[] }[] = [];

    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'GET') {
        getCount++;
        if (getCount === 1) {
          return makeResponse(200, {
            sha: 'sha-stale',
            content: utf8ToBase64(serializeSyncDataFile([remoteV1], {})),
          });
        }
        return makeResponse(200, {
          sha: 'sha-fresh',
          content: utf8ToBase64(serializeSyncDataFile([remoteV1, remoteV2], {})),
        });
      }

      if (init?.method === 'PUT') {
        putCount++;
        const parsedBody = JSON.parse(String(init.body)) as {
          sha?: string;
          content: string;
        };
        putPayloads.push(
          JSON.parse(base64ToUtf8(parsedBody.content)) as { entries: LogEntry[] }
        );
        if (putCount === 1) {
          expect(parsedBody.sha).toBe('sha-stale');
          return makeResponse(409, { message: 'Conflict: stale sha' });
        }
        expect(parsedBody.sha).toBe('sha-fresh');
        return makeResponse(200, { content: { sha: 'sha-final' } });
      }

      return makeResponse(500, {});
    });

    const result = await pushToGitHub(
      MOCK_CONFIG,
      { entries: [localEntry], goals: {} },
      fetchMock as unknown as typeof fetch
    );

    expect(getCount).toBe(2);
    expect(putCount).toBe(2);
    expect(result.retriedConflict).toBe(true);
    expect(result.sha).toBe('sha-final');
    expect(result.mergedEntries.map((e) => e.id).sort()).toEqual([
      'local-1',
      'tablet-1',
      'tablet-2',
    ]);
    expect(putPayloads[putPayloads.length - 1]?.entries).toHaveLength(3);
  });

  it('exports JSON backup without credentials and escapes CSV fields properly', () => {
    const entries: LogEntry[] = [
      {
        id: 'e1',
        date: '2026-12-16',
        pillar: 'mental',
        metric: 'books_read',
        value: 1,
        note: 'Thinking, "Fast" and Slow',
        updatedAt: '2026-12-16T10:00:00.000Z',
        deleted: false,
      },
      {
        id: 'e2',
        date: '2026-12-15',
        pillar: 'physical',
        metric: 'pushups',
        value: 10,
        updatedAt: '2026-12-15T10:00:00.000Z',
        deleted: true,
      },
    ];
    const json = createBackupJson(entries, {});
    expect(json).not.toContain('github_pat');
    const parsed = parseBackupJson(json);
    expect(parsed.entries).toHaveLength(2);

    const csv = createEntriesCsv(entries);
    expect(csv).toContain('"Thinking, ""Fast"" and Slow"');
    // Tombstones are excluded from CSV
    expect(csv).not.toContain('e2');
  });
});
