import { DB_VERSION, getDB, type StoreName } from './db';

/** Every store included in backups. Keep in sync with TeutonicDB. */
const STORES: StoreName[] = ['settings', 'cards', 'journey', 'tapestry', 'ruleExposure', 'rulebook', 'drift'];

export interface Backup {
  app: 'teutonictrack';
  schemaVersion: number;
  exportedAt: string;
  stores: Record<string, Array<{ key: IDBValidKey; value: unknown }>>;
}

/** Snapshot all local data as plain JSON (for download / moving devices). */
export async function exportData(): Promise<Backup> {
  const db = await getDB();
  const stores: Backup['stores'] = {};
  for (const name of STORES) {
    const tx = db.transaction(name);
    const [keys, values] = await Promise.all([tx.store.getAllKeys(), tx.store.getAll()]);
    stores[name] = keys.map((key, i) => ({ key, value: values[i] }));
  }
  return { app: 'teutonictrack', schemaVersion: DB_VERSION, exportedAt: new Date().toISOString(), stores };
}

/** Replace all local data with the contents of a backup. */
export async function importData(backup: Backup): Promise<void> {
  if (backup?.app !== 'teutonictrack') throw new Error('Not a TeutonicTrack backup');
  if (backup.schemaVersion > DB_VERSION) {
    throw new Error('Backup was made by a newer version of the app; update first');
  }
  const db = await getDB();
  const tx = db.transaction(STORES, 'readwrite');
  for (const name of STORES) {
    const store = tx.objectStore(name);
    await store.clear();
    for (const { key, value } of backup.stores[name] ?? []) await store.put(value as never, key as string);
  }
  await tx.done;
}

/**
 * Ask the browser not to evict our data under storage pressure.
 * Returns true if storage is (now) persistent.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

/** Whether the browser has granted persistent storage (does not prompt). */
export async function isStoragePersisted(): Promise<boolean> {
  return (await navigator.storage?.persisted?.()) ?? false;
}
