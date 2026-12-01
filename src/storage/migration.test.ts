import { openDB } from 'idb';
import { afterEach, describe, expect, it } from 'vitest';
import { closeDB, DB_NAME, DB_VERSION, exportData, getDB, getSetting, importData } from '.';

afterEach(async () => {
  await closeDB();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
});

describe('migration v2', () => {
  it('upgrades a v1 database, keeping settings and adding cards, journey and tapestry', async () => {
    const v1 = await openDB(DB_NAME, 1, {
      upgrade(db) {
        db.createObjectStore('settings');
      },
    });
    await v1.put('settings', 'dark', 'theme');
    v1.close();

    const db = await getDB();
    expect(DB_VERSION).toBeGreaterThanOrEqual(2);
    expect([...db.objectStoreNames].sort()).toEqual(['cards', 'journey', 'settings', 'tapestry']);
    expect(await getSetting('theme', null)).toBe('dark');
  });

  it('backs up and restores the new stores', async () => {
    const db = await getDB();
    await db.put('cards', { id: 'water:de' }, 'water:de');
    await db.put('journey', { stage: 1 }, 'progress');
    await db.put('tapestry', { threads: ['water'] }, 'main');
    const backup = JSON.parse(JSON.stringify(await exportData()));
    expect(Object.keys(backup.stores).sort()).toEqual(['cards', 'journey', 'settings', 'tapestry']);

    await db.clear('cards');
    await db.clear('journey');
    await db.clear('tapestry');
    await importData(backup);

    expect(await db.get('cards', 'water:de')).toEqual({ id: 'water:de' });
    expect(await db.get('journey', 'progress')).toEqual({ stage: 1 });
    expect(await db.get('tapestry', 'main')).toEqual({ threads: ['water'] });
  });
});
