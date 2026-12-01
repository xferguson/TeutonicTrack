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
  /** One FSRS card per thread × language, keyed `${threadId}:${lang}`. Validated on read (src/srs). */
  cards: {
    key: string;
    value: unknown;
  };
  /** Learner's journey through the content (shape owned by the journey feature). */
  journey: {
    key: string;
    value: unknown;
  };
  /** The learner's woven tapestry (shape owned by the tapestry feature). */
  tapestry: {
    key: string;
    value: unknown;
  };
  /** How often the learner has met each sound rule (shape owned by Shift Lab). */
  ruleExposure: {
    key: string;
    value: unknown;
  };
  /** The learner's rulebook of discovered rules (shape owned by Shift Lab). */
  rulebook: {
    key: string;
    value: unknown;
  };
  /** Progress in the Drift game (shape owned by Drift). */
  drift: {
    key: string;
    value: unknown;
  };
}

export type StoreName = 'settings' | 'cards' | 'journey' | 'tapestry' | 'ruleExposure' | 'rulebook' | 'drift';

type Migration = (db: IDBPDatabase<TeutonicDB>) => void;

const MIGRATIONS: Migration[] = [
  // v1: initial schema
  (db) => {
    db.createObjectStore('settings');
  },
  // v2: spaced-repetition cards, journey and tapestry
  (db) => {
    db.createObjectStore('cards');
    db.createObjectStore('journey');
    db.createObjectStore('tapestry');
  },
  // v3: Shift Lab and Drift
  (db) => {
    db.createObjectStore('ruleExposure');
    db.createObjectStore('rulebook');
    db.createObjectStore('drift');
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
