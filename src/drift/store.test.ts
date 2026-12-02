import { afterEach, describe, expect, it, vi } from 'vitest';
import { events } from '../app/events';
import { closeDB, DB_NAME, getDB } from '../storage';
import { answerPair, loadDrift, loadError, loaded, progress, resetDriftForTests, saveError } from './store';

afterEach(async () => {
  resetDriftForTests();
  vi.restoreAllMocks();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const stored = async () => (await getDB()).get('drift', 'pairs');

describe('drift store', () => {
  it('loads stored progress', async () => {
    await (await getDB()).put('drift', { a: { seen: 2, correct: 1 } }, 'pairs');
    await loadDrift();
    expect(loaded.value).toBe(true);
    expect(progress.value).toEqual({ a: { seen: 2, correct: 1 } });
  });

  it('starts empty when nothing is stored', async () => {
    await loadDrift();
    expect(loaded.value).toBe(true);
    expect(progress.value).toEqual({});
    expect(loadError.value).toBeNull();
  });

  it('records an answer in memory at once and persists it', async () => {
    await loadDrift();
    answerPair('a', true);
    expect(progress.value).toEqual({ a: { seen: 1, correct: 1 } });
    await vi.waitFor(async () => expect(await stored()).toEqual({ a: { seen: 1, correct: 1 } }));
  });

  it('counts each answer once, and a wrong answer as seen only', async () => {
    await loadDrift();
    answerPair('a', false);
    answerPair('a', true);
    expect(progress.value).toEqual({ a: { seen: 2, correct: 1 } });
    await vi.waitFor(async () => expect(await stored()).toEqual({ a: { seen: 2, correct: 1 } }));
  });

  it('emits no roundComplete: the tapestry and journey would record the non-thread id', async () => {
    const seen: unknown[] = [];
    const unsub = events.on('roundComplete', (e) => seen.push(e));
    await loadDrift();
    answerPair('deer-tier', false);
    answerPair('town-zaun', true);
    unsub();
    expect(seen).toEqual([]);
  });

  it('emits gameRoundComplete for each answer', async () => {
    const seen: unknown[] = [];
    const unsub = events.on('gameRoundComplete', (e) => seen.push(e));
    await loadDrift();
    answerPair('deer-tier', false);
    answerPair('town-zaun', true);
    unsub();
    expect(seen).toEqual([
      { game: 'drift', id: 'deer-tier', correct: false },
      { game: 'drift', id: 'town-zaun', correct: true },
    ]);
  });

  it('emits gameRoundComplete for each answer', async () => {
    const seen: unknown[] = [];
    const unsub = events.on('gameRoundComplete', (e) => seen.push(e));
    await loadDrift();
    answerPair('deer-tier', false);
    answerPair('town-zaun', true);
    unsub();
    expect(seen).toEqual([
      { game: 'drift', id: 'deer-tier', correct: false },
      { game: 'drift', id: 'town-zaun', correct: true },
    ]);
  });

  it('a slow load never overwrites newer answers', async () => {
    await (await getDB()).put('drift', { a: { seen: 3, correct: 3 }, b: { seen: 1, correct: 0 } }, 'pairs');
    const loading = loadDrift();
    answerPair('a', false); // answered before the load finished
    await loading;
    expect(progress.value).toEqual({ a: { seen: 4, correct: 3 }, b: { seen: 1, correct: 0 } });
    await vi.waitFor(async () => expect(await stored()).toEqual(progress.value));
  });

  it('does not overwrite stored data it cannot read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await (await getDB()).put('drift', 'garbage', 'pairs');
    await loadDrift();
    expect(loaded.value).toBe(true);
    expect(loadError.value).toMatch(/not in a form/);
    answerPair('a', true);
    expect(progress.value).toEqual({ a: { seen: 1, correct: 1 } }); // still playable
    await new Promise((r) => setTimeout(r, 50));
    expect(await stored()).toBe('garbage');
  });

  it('sets a visible error when the store cannot be read', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await getDB();
    vi.spyOn(db, 'get').mockRejectedValue(new Error('refused'));
    await loadDrift();
    expect(loaded.value).toBe(true);
    expect(loadError.value).toMatch(/refused/);
  });

  it('sets a visible error when saving is refused, and clears it on the next good save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await loadDrift();
    const db = await getDB();
    const put = vi.spyOn(db, 'put').mockRejectedValueOnce(new Error('quota'));
    answerPair('a', true);
    await vi.waitFor(() => expect(saveError.value).toBe(true));
    expect(progress.value).toEqual({ a: { seen: 1, correct: 1 } });
    put.mockRestore();
    answerPair('b', true);
    await vi.waitFor(() => expect(saveError.value).toBe(false));
  });

  it('saves one at a time, the last write holding the latest progress', async () => {
    await loadDrift();
    for (let i = 0; i < 5; i++) answerPair('a', true);
    await vi.waitFor(async () => expect(await stored()).toEqual({ a: { seen: 5, correct: 5 } }));
  });
});
