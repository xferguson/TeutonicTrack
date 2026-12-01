import { afterEach, describe, expect, it, vi } from 'vitest';
import * as storage from '../storage';
import { closeDB, DB_NAME, getSetting } from '../storage';
import { activeLangs, loadSettings, resetSettingsForTests, setLanguageActive, setSoundOn, soundOn } from './store';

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
});
