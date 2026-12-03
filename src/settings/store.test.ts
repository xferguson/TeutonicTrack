import { afterEach, describe, expect, it, vi } from 'vitest';
import * as storage from '../storage';
import { closeDB, DB_NAME, getSetting } from '../storage';
import {
  activeLangs,
  genderColours,
  resetGenderColours,
  setGenderColour,
  loadSettings,
  loomThreadId,
  resetSettingsForTests,
  setLanguageActive,
  setLoomThread,
  setSoundOn,
  settingsLoaded,
  soundOn,
} from './store';

afterEach(async () => {
  vi.restoreAllMocks();
  resetSettingsForTests();
  await closeDB();
  indexedDB.deleteDatabase(DB_NAME);
});

describe('settings store: sound', () => {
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

  it('a failed save does not undo a later choice that saved', async () => {
    vi.spyOn(storage, 'setSetting').mockRejectedValueOnce(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = setSoundOn(true);
    const b = setSoundOn(false);
    const c = setSoundOn(true);
    expect([await a, await b, await c]).toEqual([false, true, true]);
    expect(soundOn.value).toBe(true);
    expect(await getSetting('soundOn', null)).toBe(true);
  });
});

describe('settings store: active languages', () => {
  it('defaults to German and Dutch', async () => {
    await loadSettings();
    expect(activeLangs.value).toEqual(['de', 'nl']);
  });

  it('persists a toggle, keeping languages in display order', async () => {
    expect(await setLanguageActive('sv', true)).toBe(true);
    expect(await setLanguageActive('af', true)).toBe(true);
    expect(activeLangs.value).toEqual(['de', 'nl', 'af', 'sv']);
    expect(await getSetting('activeLangs', null)).toEqual(['de', 'nl', 'af', 'sv']);
    expect(await setLanguageActive('de', false)).toBe(true);
    expect(activeLangs.value).toEqual(['nl', 'af', 'sv']);
  });

  it('loads a stored choice', async () => {
    await storage.setSetting('activeLangs', ['is', 'da']);
    await loadSettings();
    expect(activeLangs.value).toEqual(['da', 'is']);
  });

  it('ignores a stored value that is not a usable language list', async () => {
    await storage.setSetting('activeLangs', ['xx', 'en']);
    await loadSettings();
    expect(activeLangs.value).toEqual(['de', 'nl']);
  });

  it('keeps at least one non-English language active', async () => {
    expect(await setLanguageActive('de', false)).toBe(true);
    expect(await setLanguageActive('nl', false)).toBe(false);
    expect(activeLangs.value).toEqual(['nl']);
  });

  it('never treats English as a toggleable language', async () => {
    expect(await setLanguageActive('en', true)).toBe(false);
    expect(activeLangs.value).toEqual(['de', 'nl']);
  });

  it('does not let a late load overwrite a choice the user already made', async () => {
    await storage.setSetting('activeLangs', ['de']);
    const loading = loadSettings();
    await setLanguageActive('sv', true);
    await loading;
    expect(activeLangs.value).toEqual(['de', 'nl', 'sv']);
  });

  it('a sound change does not block loading the stored languages', async () => {
    await storage.setSetting('activeLangs', ['is']);
    const loading = loadSettings();
    await setSoundOn(true);
    await loading;
    expect(activeLangs.value).toEqual(['is']);
  });

  it('reverts and reports failure when saving fails', async () => {
    vi.spyOn(storage, 'setSetting').mockRejectedValueOnce(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await setLanguageActive('sv', true)).toBe(false);
    expect(activeLangs.value).toEqual(['de', 'nl']);
  });

  it('a failed save undoes only its own toggle, and storage matches what is shown', async () => {
    vi.spyOn(storage, 'setSetting').mockRejectedValueOnce(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = setLanguageActive('sv', true);
    const b = setLanguageActive('da', true);
    expect(activeLangs.value).toEqual(['de', 'nl', 'sv', 'da']);
    expect([await a, await b]).toEqual([false, true]);
    expect(activeLangs.value).toEqual(['de', 'nl', 'da']);
    expect(await getSetting('activeLangs', null)).toEqual(['de', 'nl', 'da']);
  });

  it('a failed save does not stop the stored value from loading', async () => {
    vi.spyOn(storage, 'setSetting').mockRejectedValueOnce(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await setLanguageActive('sv', true)).toBe(false);
    await storage.setSetting('activeLangs', ['is']);
    await loadSettings();
    expect(activeLangs.value).toEqual(['is']);
  });
});

describe('settings store: Loom position', () => {
  it('has no saved thread by default', async () => {
    await loadSettings();
    expect(loomThreadId.value).toBeNull();
  });

  it('persists the current thread', async () => {
    expect(await setLoomThread('water')).toBe(true);
    expect(loomThreadId.value).toBe('water');
    expect(await getSetting('loomThread', null)).toBe('water');
  });

  it('loads a stored thread', async () => {
    await storage.setSetting('loomThread', 'house');
    await loadSettings();
    expect(loomThreadId.value).toBe('house');
  });

  it('ignores a stored value that is not a thread id', async () => {
    await storage.setSetting('loomThread', 7);
    await loadSettings();
    expect(loomThreadId.value).toBeNull();
  });
});

describe('settings store: gender colours', () => {
  it('starts with no colours of the learner\'s own', async () => {
    await loadSettings();
    expect(genderColours.value).toEqual({});
  });

  it('persists a chosen colour, and a reload reads it back', async () => {
    await loadSettings();
    expect(await setGenderColour('m', '#123456')).toBe(true);
    expect(genderColours.value).toEqual({ m: '#123456' });
    expect(await getSetting('genderColours', null)).toEqual({ m: '#123456' });
    resetSettingsForTests();
    await loadSettings();
    expect(genderColours.value).toEqual({ m: '#123456' });
  });

  it('refuses a colour that is not #rrggbb, changing nothing', async () => {
    await loadSettings();
    expect(await setGenderColour('m', 'blue')).toBe(false);
    expect(genderColours.value).toEqual({});
  });

  it('puts every gender back to its default', async () => {
    await loadSettings();
    await setGenderColour('m', '#123456');
    await setGenderColour('f', '#654321');
    expect(await resetGenderColours()).toBe(true);
    expect(genderColours.value).toEqual({});
    expect(await getSetting('genderColours', null)).toEqual({});
  });

  it('ignores the unusable parts of a stored value', async () => {
    await storage.setSetting('genderColours', { m: '#123456', f: 'pink' });
    await loadSettings();
    expect(genderColours.value).toEqual({ m: '#123456' });
  });

  it('keeps the shown colour when saving fails, and says so', async () => {
    await loadSettings();
    vi.spyOn(storage, 'setSetting').mockRejectedValueOnce(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await setGenderColour('n', '#abcdef')).toBe(false);
    expect(genderColours.value).toEqual({});
  });
});

describe('settings store: loaded flag', () => {
  it('is false until settings have loaded', async () => {
    expect(settingsLoaded.value).toBe(false);
    await loadSettings();
    expect(settingsLoaded.value).toBe(true);
  });

  it('is set even when loading fails, so the app can carry on with defaults', async () => {
    vi.spyOn(storage, 'getSetting').mockRejectedValue(new Error('blocked'));
    await expect(loadSettings()).rejects.toThrow('blocked');
    expect(settingsLoaded.value).toBe(true);
    expect(activeLangs.value).toEqual(['de', 'nl']);
  });
});
