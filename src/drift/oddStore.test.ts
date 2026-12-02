import { afterEach, describe, expect, it, vi } from 'vitest';
import { events } from '../app/events';
import { closeDB, DB_NAME, getDB } from '../storage';
import { ODD_KEY, oddStore } from './oddStore';
import { answerPair, loadDrift, progress as pairsProgress, resetDriftForTests } from './store';

const { progress, loaded, loadError, saveError } = oddStore;

afterEach(async () => {
  oddStore.resetForTests();
  resetDriftForTests();
  vi.restoreAllMocks();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const stored = async () => (await getDB()).get('drift', ODD_KEY);

describe('odd one out store', () => {
  it('uses a key of its own, not the pairs key', () => {
    expect(ODD_KEY).toBe('oddOneOut');
    expect(ODD_KEY).not.toBe('pairs');
  });

  it('loads stored progress', async () => {
    await (await getDB()).put('drift', { a: { seen: 2, correct: 1 } }, ODD_KEY);
    await oddStore.load();
    expect(loaded.value).toBe(true);
    expect(progress.value).toEqual({ a: { seen: 2, correct: 1 } });
  });

  it('starts empty when nothing is stored', async () => {
    await oddStore.load();
    expect(loaded.value).toBe(true);
    expect(progress.value).toEqual({});
    expect(loadError.value).toBeNull();
  });

  it('records an answer in memory at once and persists it under its own key only', async () => {
    await oddStore.load();
    oddStore.answer('a', true);
    expect(progress.value).toEqual({ a: { seen: 1, correct: 1 } });
    await vi.waitFor(async () => expect(await stored()).toEqual({ a: { seen: 1, correct: 1 } }));
    expect(await (await getDB()).get('drift', 'pairs')).toBeUndefined();
  });

  it('does not touch the pairs progress, and pairs answers do not touch it', async () => {
    await (await getDB()).put('drift', { p: { seen: 1, correct: 1 } }, 'pairs');
    await loadDrift();
    await oddStore.load();
    oddStore.answer('a', false);
    answerPair('q', true);
    expect(pairsProgress.value).toEqual({ p: { seen: 1, correct: 1 }, q: { seen: 1, correct: 1 } });
    expect(progress.value).toEqual({ a: { seen: 1, correct: 0 } });
    await vi.waitFor(async () => expect(await stored()).toEqual({ a: { seen: 1, correct: 0 } }));
  });

  it('counts each answer once, and a wrong answer as seen only', async () => {
    await oddStore.load();
    oddStore.answer('a', false);
    oddStore.answer('a', true);
    expect(progress.value).toEqual({ a: { seen: 2, correct: 1 } });
    await vi.waitFor(async () => expect(await stored()).toEqual({ a: { seen: 2, correct: 1 } }));
  });

  it('emits no roundComplete', async () => {
    const seen: unknown[] = [];
    const unsub = events.on('roundComplete', (e) => seen.push(e));
    await oddStore.load();
    oddStore.answer('and-och', true);
    unsub();
    expect(seen).toEqual([]);
  });

  it('emits gameRoundComplete as oddOneOut', async () => {
    const seen: unknown[] = [];
    const unsub = events.on('gameRoundComplete', (e) => seen.push(e));
    await oddStore.load();
    oddStore.answer('and-och', true);
    unsub();
    expect(seen).toEqual([{ game: 'oddOneOut', id: 'and-och', correct: true }]);
  });

  it('emits gameRoundComplete as oddOneOut', async () => {
    const seen: unknown[] = [];
    const unsub = events.on('gameRoundComplete', (e) => seen.push(e));
    await oddStore.load();
    oddStore.answer('and-och', true);
    unsub();
    expect(seen).toEqual([{ game: 'oddOneOut', id: 'and-och', correct: true }]);
  });

  it('a slow load never overwrites newer answers', async () => {
    await (await getDB()).put('drift', { a: { seen: 3, correct: 3 }, b: { seen: 1, correct: 0 } }, ODD_KEY);
    const loading = oddStore.load();
    oddStore.answer('a', false);
    await loading;
    expect(progress.value).toEqual({ a: { seen: 4, correct: 3 }, b: { seen: 1, correct: 0 } });
    await vi.waitFor(async () => expect(await stored()).toEqual(progress.value));
  });

  it('reads the stored data once per session', async () => {
    const db = await getDB();
    const get = vi.spyOn(db, 'get');
    await oddStore.load();
    await oddStore.load();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('does not overwrite stored data it cannot read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await (await getDB()).put('drift', 'garbage', ODD_KEY);
    await oddStore.load();
    expect(loaded.value).toBe(true);
    expect(loadError.value).toMatch(/not in a form/);
    oddStore.answer('a', true);
    expect(progress.value).toEqual({ a: { seen: 1, correct: 1 } });
    await new Promise((r) => setTimeout(r, 50));
    expect(await stored()).toBe('garbage');
  });

  it('sets a visible error when the store cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await getDB();
    vi.spyOn(db, 'get').mockRejectedValue(new Error('refused'));
    await oddStore.load();
    expect(loaded.value).toBe(true);
    expect(loadError.value).toMatch(/refused/);
  });

  it('sets a visible error when saving is refused, and clears it on the next good save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await oddStore.load();
    const db = await getDB();
    const put = vi.spyOn(db, 'put').mockRejectedValueOnce(new Error('quota'));
    oddStore.answer('a', true);
    await vi.waitFor(() => expect(saveError.value).toBe(true));
    expect(progress.value).toEqual({ a: { seen: 1, correct: 1 } });
    put.mockRestore();
    oddStore.answer('b', true);
    await vi.waitFor(() => expect(saveError.value).toBe(false));
  });

  it('saves one at a time, the last write holding the latest progress', async () => {
    await oddStore.load();
    for (let i = 0; i < 5; i++) oddStore.answer('a', true);
    await vi.waitFor(async () => expect(await stored()).toEqual({ a: { seen: 5, correct: 5 } }));
  });
});
