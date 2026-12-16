import type { GoalsMap, LogEntry, SyncDataFile } from '../types/models';
import { serializeSyncDataFile, validateSyncDataFile } from './sync';

function escapeCsvField(val: string | number | boolean | undefined): string {
  const s = val === undefined ? '' : String(val);
  if (s.includes('"') || s.includes(',') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Exports entries and goals as formatted JSON (never includes GitHub PAT or device settings).
 */
export function createBackupJson(entries: LogEntry[], goals: GoalsMap): string {
  return serializeSyncDataFile(entries, goals);
}

/**
 * Parses and validates an imported backup JSON file.
 */
export function parseBackupJson(text: string): SyncDataFile {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new Error(
      `Invalid JSON file: ${err instanceof Error ? err.message : 'parse error'}`
    );
  }
  return validateSyncDataFile(raw);
}

/**
 * Exports active (non-deleted) log entries as an RFC-4180 CSV string.
 */
export function createEntriesCsv(entries: LogEntry[]): string {
  const header = ['date', 'pillar', 'metric', 'value', 'note', 'id', 'updatedAt'];
  const active = entries
    .filter((e) => !e.deleted)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return a.updatedAt < b.updatedAt ? 1 : -1;
    });

  const rows = [header.join(',')];
  for (const e of active) {
    rows.push(
      [
        escapeCsvField(e.date),
        escapeCsvField(e.pillar),
        escapeCsvField(e.metric),
        escapeCsvField(e.value),
        escapeCsvField(e.note ?? ''),
        escapeCsvField(e.id),
        escapeCsvField(e.updatedAt),
      ].join(',')
    );
  }
  return rows.join('\r\n') + '\r\n';
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
