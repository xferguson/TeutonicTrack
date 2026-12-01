import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

/**
 * Local-first storage for TeutonicTrack.
 *
 * All user data lives in IndexedDB on the device. The schema is versioned: to add or
 * change object stores, append a migration to MIGRATIONS (never edit an existing one)
 * and extend TeutonicDB below. DB_VERSION is derived from the migration count.
 */

export interface TeutonicDB extends DBSchema {
  /** Simple key/value store for app settings and small bits of state. */
  settings: {
    key: string;
    value: unknown;
  };
}

export type StoreName = 'settings';

type Migration = (db: IDBPDatabase<TeutonicDB>) => void;

const MIGRATIONS: Migration[] = [
  // v1: initial schema
  (db) => {
    db.createObjectStore('settings');
  },
];

export const DB_NAME = 'teutonictrack';
export const DB_VERSION = MIGRATIONS.length;

let dbPromise: Promise<IDBPDatabase<TeutonicDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<TeutonicDB>> {
  dbPromise ??= openDB<TeutonicDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      for (let v = oldVersion; v < MIGRATIONS.length; v++) MIGRATIONS[v](db);
    },
    blocking() {
      // A newer version of the app (another tab) wants to upgrade: let it.
      void closeDB();
    },
  });
  return dbPromise;
}

export async function closeDB(): Promise<void> {
  if (!dbPromise) return;
  const db = await dbPromise;
  dbPromise = null;
  db.close();
}
