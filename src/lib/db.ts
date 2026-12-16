import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { GoalsMap, LogEntry, Metric, Pillar } from '../types/models';

interface StoredGoalRecord {
  key: string; // `${metric}:${year}`
  metric: Metric;
  year: string;
  target: number;
  updatedAt: string;
}

interface PillarsDBSchema extends DBSchema {
  entries: {
    key: string;
    value: LogEntry;
    indexes: {
      'by-date': string;
      'by-metric': Metric;
      'by-pillar': Pillar;
    };
  };
  goals: {
    key: string;
    value: StoredGoalRecord;
  };
}

const DB_NAME = 'pillars-goal-tracker-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PillarsDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<PillarsDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<PillarsDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('entries')) {
          const entryStore = db.createObjectStore('entries', { keyPath: 'id' });
          entryStore.createIndex('by-date', 'date');
          entryStore.createIndex('by-metric', 'metric');
          entryStore.createIndex('by-pillar', 'pillar');
        }
        if (!db.objectStoreNames.contains('goals')) {
          db.createObjectStore('goals', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllEntries(): Promise<LogEntry[]> {
  const db = await getDb();
  return db.getAll('entries');
}

export async function putEntry(entry: LogEntry): Promise<void> {
  const db = await getDb();
  await db.put('entries', entry);
}

export async function putEntriesBulk(entries: LogEntry[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('entries', 'readwrite');
  for (const entry of entries) {
    await tx.store.put(entry);
  }
  await tx.done;
}

export async function getAllGoalsMap(): Promise<GoalsMap> {
  const db = await getDb();
  const records = await db.getAll('goals');
  const map: GoalsMap = {};
  for (const rec of records) {
    if (!map[rec.metric]) {
      map[rec.metric] = {};
    }
    map[rec.metric]![rec.year] = {
      target: rec.target,
      updatedAt: rec.updatedAt,
    };
  }
  return map;
}

export async function putGoal(
  metric: Metric,
  year: string,
  target: number,
  updatedAt: string
): Promise<void> {
  const db = await getDb();
  await db.put('goals', {
    key: `${metric}:${year}`,
    metric,
    year,
    target,
    updatedAt,
  });
}

export async function putGoalsMapBulk(goalsMap: GoalsMap): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('goals', 'readwrite');
  for (const [metric, yearMap] of Object.entries(goalsMap) as [
    Metric,
    Record<string, { target: number; updatedAt: string }> | undefined,
  ][]) {
    if (!yearMap) continue;
    for (const [year, rec] of Object.entries(yearMap)) {
      await tx.store.put({
        key: `${metric}:${year}`,
        metric,
        year,
        target: rec.target,
        updatedAt: rec.updatedAt,
      });
    }
  }
  await tx.done;
}

export async function saveMergedStateToDb(
  entries: LogEntry[],
  goals: GoalsMap
): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['entries', 'goals'], 'readwrite');
  const entryStore = tx.objectStore('entries');
  for (const entry of entries) {
    await entryStore.put(entry);
  }
  const goalStore = tx.objectStore('goals');
  for (const [metric, yearMap] of Object.entries(goals) as [
    Metric,
    Record<string, { target: number; updatedAt: string }> | undefined,
  ][]) {
    if (!yearMap) continue;
    for (const [year, rec] of Object.entries(yearMap)) {
      await goalStore.put({
        key: `${metric}:${year}`,
        metric,
        year,
        target: rec.target,
        updatedAt: rec.updatedAt,
      });
    }
  }
  await tx.done;
}
