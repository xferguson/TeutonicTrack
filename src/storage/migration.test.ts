import { openDB } from 'idb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closeDB, DB_NAME, DB_VERSION, exportData, getDB, getSetting, importData } from '.';

const V2_STORES = ['cards', 'journey', 'settings', 'tapestry'];
const V3_STORES = ['drift', 'ruleExposure', 'rulebook'];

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
    expect([...db.objectStoreNames].sort()).toEqual([...V2_STORES, ...V3_STORES].sort());
    expect(await getSetting('theme', null)).toBe('dark');
  });

  it('backs up and restores the new stores', async () => {
    const db = await getDB();
    await db.put('cards', { id: 'water:de' }, 'water:de');
    await db.put('journey', { stage: 1 }, 'progress');
    await db.put('tapestry', { threads: ['water'] }, 'main');
    const backup = JSON.parse(JSON.stringify(await exportData()));
    expect(Object.keys(backup.stores).sort()).toEqual([...V2_STORES, ...V3_STORES].sort());

    await db.clear('cards');
    await db.clear('journey');
    await db.clear('tapestry');
    await importData(backup);

    expect(await db.get('cards', 'water:de')).toEqual({ id: 'water:de' });
    expect(await db.get('journey', 'progress')).toEqual({ stage: 1 });
    expect(await db.get('tapestry', 'main')).toEqual({ threads: ['water'] });
  });
});

describe('migration v3', () => {
  it('upgrades a v2 database, keeping every record and adding the game stores', async () => {
    const v2 = await openDB(DB_NAME, 2, {
      upgrade(db) {
        db.createObjectStore('settings');
        db.createObjectStore('cards');
        db.createObjectStore('journey');
        db.createObjectStore('tapestry');
      },
    });
    await v2.put('settings', 'dark', 'theme');
    await v2.put('cards', { id: 'water:de' }, 'water:de');
    await v2.put('journey', { stage: 1 }, 'progress');
    await v2.put('tapestry', { threads: ['water'] }, 'main');
    v2.close();

    const db = await getDB();
    expect(DB_VERSION).toBeGreaterThanOrEqual(3);
    expect([...db.objectStoreNames].sort()).toEqual([...V2_STORES, ...V3_STORES].sort());
    expect(await getSetting('theme', null)).toBe('dark');
    expect(await db.get('cards', 'water:de')).toEqual({ id: 'water:de' });
    expect(await db.get('journey', 'progress')).toEqual({ stage: 1 });
    expect(await db.get('tapestry', 'main')).toEqual({ threads: ['water'] });
    for (const name of V3_STORES) expect(await db.count(name as 'drift')).toBe(0);
  });

  it('backs up and restores the game stores', async () => {
    const db = await getDB();
    await db.put('ruleExposure', { seen: 3 }, 'grimm-p');
    await db.put('rulebook', { learned: ['grimm-p'] }, 'main');
    await db.put('drift', { best: 7 }, 'main');
    const backup = JSON.parse(JSON.stringify(await exportData()));
    expect(backup.stores.ruleExposure).toEqual([{ key: 'grimm-p', value: { seen: 3 } }]);

    await db.clear('ruleExposure');
    await db.clear('rulebook');
    await db.clear('drift');
    await importData(backup);

    expect(await db.get('ruleExposure', 'grimm-p')).toEqual({ seen: 3 });
    expect(await db.get('rulebook', 'main')).toEqual({ learned: ['grimm-p'] });
    expect(await db.get('drift', 'main')).toEqual({ best: 7 });
  });

  it('imports a v2 backup without the game stores, leaving them empty', async () => {
    const db = await getDB();
    await db.put('drift', { best: 7 }, 'main');
    await importData({
      app: 'teutonictrack',
      schemaVersion: 2,
      exportedAt: '2026-01-01T00:00:00Z',
      stores: { settings: [{ key: 'theme', value: 'dark' }] },
    });
    expect(await db.count('drift')).toBe(0);
    expect(await getSetting('theme', null)).toBe('dark');
  });

  it('fails visibly when storage is refused', async () => {
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    await expect(exportData()).rejects.toThrow(/denied/);
    vi.restoreAllMocks();
  });
});
