import { afterEach, describe, expect, it, vi } from 'vitest';
import * as storage from '../storage';
import { closeDB, DB_NAME, getSetting } from '../storage';
import { loadSettings, resetSettingsForTests, setSoundOn, soundOn } from './store';

afterEach(async () => {
  vi.restoreAllMocks();
  resetSettingsForTests();
  await closeDB();
  indexedDB.deleteDatabase(DB_NAME);
});

describe('settings store', () => {
  it('defaults sound to off and persists changes', async () => {
    await loadSettings();
    expect(soundOn.value).toBe(false);
    expect(await setSoundOn(true)).toBe(true);
    expect(await getSetting('soundOn', false)).toBe(true);
  });

  it('does not let a late load overwrite a choice the user already made', async () => {
    await storage.setSetting('soundOn', false);
    const loading = loadSettings();
    await setSoundOn(true);
    await loading;
    expect(soundOn.value).toBe(true);
  });

  it('reverts and reports failure when saving fails', async () => {
    vi.spyOn(storage, 'setSetting').mockRejectedValueOnce(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await setSoundOn(true)).toBe(false);
    expect(soundOn.value).toBe(false);
  });
});
