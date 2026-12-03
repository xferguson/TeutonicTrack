import { afterEach, describe, expect, it, vi } from 'vitest';
import { events } from '../app/events';
import { closeDB, DB_NAME, getDB } from '../storage';
import {
  chooseNode,
  chosen,
  clearChosen,
  completed,
  journeyError,
  journeyLoaded,
  loadJourney,
  resetJourneyForTests,
  startJourney,
} from './store';

afterEach(async () => {
  vi.restoreAllMocks();
  resetJourneyForTests();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const finish = (threadId: string) => events.emit('roundComplete', { threadId, misses: 0 });
const stored = async (key: string) => (await getDB()).get('journey', key);

describe('journey and game events', () => {
  it('ignores gameRoundComplete, so game ids never become completed threads', async () => {
    const stop = startJourney();
    events.emit('gameRoundComplete', { game: 'drift', id: 'deer-tier', correct: true });
    expect(completed.value.size).toBe(0);
    stop();
  });
});

describe('journey store with progress from older content', () => {
  it('keeps stored thread and node ids it has never heard of, without throwing', async () => {
    const db = await getDB();
    await db.put('journey', ['water', 'gone-from-the-sheet'], 'completed');
    await db.put('journey', 'node-that-no-longer-exists', 'chosen');
    await loadJourney();
    expect(journeyError.value).toBeNull();
    expect([...completed.value]).toEqual(['water', 'gone-from-the-sheet']);
    expect(chosen.value).toBe('node-that-no-longer-exists');
  });
});

describe('journey store', () => {
  it('records finished threads from roundComplete events and persists them', async () => {
    const stop = startJourney();
    finish('water');
    finish('house');
    finish('water');
    expect([...completed.value].sort()).toEqual(['house', 'water']);
    await vi.waitFor(async () => expect(((await stored('completed')) as string[]).sort()).toEqual(['house', 'water']));
    stop();
  });

  it('stops recording after unsubscribe', () => {
    startJourney()();
    finish('water');
    expect(completed.value.size).toBe(0);
  });

  it('loads stored progress and the chosen node', async () => {
    const db = await getDB();
    await db.put('journey', ['water', 'house'], 'completed');
    await db.put('journey', 'sun-and-sea', 'chosen');
    await loadJourney();
    expect([...completed.value].sort()).toEqual(['house', 'water']);
    expect(chosen.value).toBe('sun-and-sea');
    expect(journeyLoaded.value).toBe(true);
    expect(journeyError.value).toBeNull();
  });

  it('a load finishing after new progress keeps both', async () => {
    await (await getDB()).put('journey', ['water'], 'completed');
    const stop = startJourney();
    finish('house');
    await loadJourney();
    expect([...completed.value].sort()).toEqual(['house', 'water']);
    stop();
  });

  it('a load finishing after the learner chose a node does not clobber the choice', async () => {
    await (await getDB()).put('journey', 'old-node', 'chosen');
    chooseNode('new-node');
    await loadJourney();
    expect(chosen.value).toBe('new-node');
    await vi.waitFor(async () => expect(await stored('chosen')).toBe('new-node'));
  });

  it('clearChosen forgets the node, in memory and in storage', async () => {
    chooseNode('sun-and-sea');
    await vi.waitFor(async () => expect(await stored('chosen')).toBe('sun-and-sea'));
    clearChosen();
    expect(chosen.value).toBeNull();
    await vi.waitFor(async () => expect(await stored('chosen')).toBeUndefined());
    await loadJourney();
    expect(chosen.value).toBeNull();
  });

  it('ignores malformed stored data, with a warning, and still loads', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await getDB();
    await db.put('journey', { not: 'an array' }, 'completed');
    await db.put('journey', 42, 'chosen');
    await loadJourney();
    expect(completed.value.size).toBe(0);
    expect(chosen.value).toBeNull();
    expect(journeyLoaded.value).toBe(true);
    expect(warn).toHaveBeenCalled();
  });

  it('drops non-string entries of a stored list and keeps the rest', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    await (await getDB()).put('journey', ['water', 7, '', null, 'house'], 'completed');
    await loadJourney();
    expect([...completed.value].sort()).toEqual(['house', 'water']);
  });

  it('when storage is refused it keeps progress in memory and says so', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await getDB();
    vi.spyOn(db, 'put').mockRejectedValue(new Error('quota'));
    const stop = startJourney();
    finish('water');
    expect(completed.value.has('water')).toBe(true);
    await vi.waitFor(() => expect(journeyError.value).toMatch(/could not be saved/i));
    stop();
  });

  it('when storage cannot be read it still opens, with a message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await getDB();
    vi.spyOn(db, 'get').mockRejectedValue(new Error('denied'));
    await loadJourney();
    expect(journeyLoaded.value).toBe(true);
    expect(journeyError.value).toMatch(/could not be loaded/i);
  });
});
