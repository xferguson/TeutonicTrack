import { afterEach, describe, expect, it } from 'vitest';
import { closeDB, DB_NAME, DB_VERSION, deleteSetting, exportData, getSetting, importData, setSetting } from '.';

afterEach(async () => {
  await closeDB();
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
});

describe('settings', () => {
  it('returns the fallback for missing keys', async () => {
    expect(await getSetting('missing', 42)).toBe(42);
  });

  it('round-trips values and deletes them', async () => {
    await setSetting('languages', ['de', 'nl', 'sv']);
    expect(await getSetting('languages', [])).toEqual(['de', 'nl', 'sv']);
    await deleteSetting('languages');
    expect(await getSetting('languages', null)).toBeNull();
  });
});

describe('backup', () => {
  it('exports and re-imports all data', async () => {
    await setSetting('theme', 'dark');
    const backup = await exportData();
    expect(backup.schemaVersion).toBe(DB_VERSION);

    await setSetting('theme', 'light');
    await setSetting('extra', true);
    await importData(JSON.parse(JSON.stringify(backup)));

    expect(await getSetting('theme', null)).toBe('dark');
    expect(await getSetting('extra', null)).toBeNull();
  });

  it('rejects foreign or newer backups', async () => {
    await expect(importData({} as never)).rejects.toThrow(/Not a TeutonicTrack/);
    const backup = await exportData();
    await expect(importData({ ...backup, schemaVersion: DB_VERSION + 1 })).rejects.toThrow(/newer/);
  });
});
