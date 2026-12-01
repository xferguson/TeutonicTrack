import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEventBus, type AppEvents } from '../app/events';
import { closeDB, DB_NAME, getDB } from '../storage';
import { gameRows, loadError, loaded, resetTapestryForTests, rows, saveError, startTapestry } from './store';

afterEach(async () => {
  resetTapestryForTests();
  vi.restoreAllMocks();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const setup = () => {
  const bus = createEventBus<AppEvents>();
  const stop = startTapestry(bus, () => ['de', 'nl']);
  return { bus, stop, done: () => vi.waitFor(() => expect(loaded.value).toBe(true)) };
};
const complete = (bus: ReturnType<typeof setup>['bus'], threadId = 'water') =>
  bus.emit('roundComplete', { threadId, misses: 0 });
const stored = async () => (await getDB()).get('tapestry', 'main');

describe('tapestry store: games', () => {
  it('records a game result as its own row and persists it, leaving thread rows alone', async () => {
    const { bus, stop, done } = setup();
    await done();
    bus.emit('gameRoundComplete', { game: 'drift', id: 'deer-tier', correct: true });
    expect(gameRows.value).toEqual([{ game: 'drift', id: 'deer-tier', plays: 1, correct: 1 }]);
    expect(rows.value).toEqual([]);
    await vi.waitFor(async () =>
      expect(await stored()).toEqual({ rows: [], gameRows: [{ game: 'drift', id: 'deer-tier', plays: 1, correct: 1 }] }),
    );
    stop();
  });

  it('roundComplete does not add game rows', async () => {
    const { bus, stop, done } = setup();
    await done();
    complete(bus);
    expect(gameRows.value).toEqual([]);
    stop();
  });

  it('loads stored game rows and keeps ones recorded before the load finished', async () => {
    await (await getDB()).put(
      'tapestry',
      { rows: [], gameRows: [{ game: 'drift', id: 'a', plays: 2, correct: 1 }] },
      'main',
    );
    const { bus, stop, done } = setup();
    bus.emit('gameRoundComplete', { game: 'drift', id: 'a', correct: true });
    await done();
    expect(gameRows.value).toEqual([{ game: 'drift', id: 'a', plays: 3, correct: 2 }]);
    stop();
  });
});

describe('tapestry store', () => {
  it('weaves a row on roundComplete and persists it', async () => {
    const { bus, stop, done } = setup();
    await done();
    complete(bus);
    expect(rows.value).toEqual([{ threadId: 'water', langs: ['de', 'nl'], weaves: 1 }]);
    await vi.waitFor(async () => expect(await stored()).toEqual({ rows: rows.value, gameRows: [] }));
    stop();
  });

  it('stops weaving after unsubscribe', async () => {
    const { bus, stop, done } = setup();
    await done();
    stop();
    complete(bus);
    expect(rows.value).toEqual([]);
  });

  it('loads stored rows, skipping invalid ones', async () => {
    await (await getDB()).put('tapestry', { rows: [{ threadId: 'a', langs: ['sv'], weaves: 2 }, 'junk'] }, 'main');
    const { stop, done } = setup();
    await done();
    expect(rows.value).toEqual([{ threadId: 'a', langs: ['sv'], weaves: 2 }]);
    stop();
  });

  it('a row woven before the load finishes survives it, and the stored rows are kept', async () => {
    await (await getDB()).put('tapestry', { rows: [{ threadId: 'a', langs: ['sv'], weaves: 1 }] }, 'main');
    const { bus, stop, done } = setup();
    complete(bus, 'b'); // before the load has resolved
    await done();
    expect(rows.value.map((r) => r.threadId)).toEqual(['a', 'b']);
    await vi.waitFor(async () => expect(await stored()).toEqual({ rows: rows.value, gameRows: [] }));
    stop();
  });

  it('shows an error and does not overwrite storage it could not read', async () => {
    await (await getDB()).put('tapestry', { threads: ['water'] }, 'main');
    const { bus, stop, done } = setup();
    await done();
    expect(loadError.value).not.toBeNull();
    complete(bus);
    expect(rows.value).toHaveLength(1);
    await new Promise((r) => setTimeout(r, 20));
    expect(await stored()).toEqual({ threads: ['water'] });
    stop();
  });

  it('keeps the row in memory and flags a save error when storage refuses', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { bus, stop, done } = setup();
    await done();
    const db = await getDB();
    vi.spyOn(db, 'put').mockRejectedValue(new Error('quota'));
    complete(bus);
    expect(rows.value).toHaveLength(1);
    await vi.waitFor(() => expect(saveError.value).toBe(true));
    stop();
  });

  it('clears the save error after a later save succeeds', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { bus, stop, done } = setup();
    await done();
    const db = await getDB();
    const put = vi.spyOn(db, 'put').mockRejectedValueOnce(new Error('quota'));
    complete(bus, 'a');
    await vi.waitFor(() => expect(saveError.value).toBe(true));
    put.mockRestore();
    complete(bus, 'b');
    await vi.waitFor(() => expect(saveError.value).toBe(false));
    expect((await stored()) as { rows: unknown[] }).toEqual({ rows: rows.value, gameRows: [] });
    stop();
  });

  it('reports a failed load without crashing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await getDB();
    vi.spyOn(db, 'get').mockRejectedValue(new Error('denied'));
    const { stop, done } = setup();
    await done();
    expect(loadError.value).toMatch(/denied/);
    stop();
  });
});
