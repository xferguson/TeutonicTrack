import { afterEach, describe, expect, it, vi } from 'vitest';
import * as storage from '../storage';
import { closeDB, DB_NAME, getSetting } from '../storage';
import { genderTint, loadGenderTint, resetGenderTintForTests, setGenderTint } from './genderTint';

afterEach(async () => {
  vi.restoreAllMocks();
  resetGenderTintForTests();
  await closeDB();
  indexedDB.deleteDatabase(DB_NAME);
});

describe('gender tint setting', () => {
  it('is on until the learner turns it off', async () => {
    expect(genderTint.value).toBe(true);
    await loadGenderTint();
    expect(genderTint.value).toBe(true);
  });

  it('persists the off switch and reads it back', async () => {
    expect(await setGenderTint(false)).toBe(true);
    expect(genderTint.value).toBe(false);
    expect(await getSetting('genderTint', true)).toBe(false);
    resetGenderTintForTests();
    await loadGenderTint();
    expect(genderTint.value).toBe(false);
  });

  it('ignores a stored value that is not a boolean', async () => {
    await storage.setSetting('genderTint', 'nope');
    await loadGenderTint();
    expect(genderTint.value).toBe(true);
  });

  it('does not let a late load overwrite a choice already made', async () => {
    await storage.setSetting('genderTint', true);
    const loading = loadGenderTint();
    await setGenderTint(false);
    await loading;
    expect(genderTint.value).toBe(false);
  });

  it('reverts and reports failure when saving fails', async () => {
    vi.spyOn(storage, 'setSetting').mockRejectedValueOnce(new Error('blocked'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await setGenderTint(false)).toBe(false);
    expect(genderTint.value).toBe(true);
  });

  it('stays on, with a logged error, when storage cannot be read', async () => {
    vi.spyOn(storage, 'getSetting').mockRejectedValueOnce(new Error('refused'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await loadGenderTint();
    expect(genderTint.value).toBe(true);
  });
});
