import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEventBus, events, type AppEvents } from '../app/events';
import type { LangCode, Thread } from '../contracts/content';
import { closeDB, DB_NAME, getDB } from '../storage';
import { UNLOCK_THRESHOLD } from './exposure';
import {
  exposureCounts,
  learned,
  resetShiftLabForTests,
  ruleProgress,
  shiftLabError,
  shiftLabLoaded,
  startShiftLab,
  unlocked,
} from './store';

afterEach(async () => {
  resetShiftLabForTests();
  vi.restoreAllMocks();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const mk = (id: string, rules?: Thread['rules']): Thread => ({
  id,
  tier: 'core',
  gloss: id,
  forms: { en: id, de: id, nl: id },
  rules,
});
const threads: Record<string, Thread> = {
  none: mk('none'),
  one: mk('one', { de: ['t-z'] }),
  many: mk('many', { de: ['t-z', 't-tz', 't-ss'], nl: ['t-ss'] }),
  twice: mk('twice', { de: ['t-z', 't-z'] }),
  odd: mk('odd', { de: ['t-z', 'no-such-rule'] }),
};

const setup = (lookup = async (id: string) => threads[id]) => {
  const bus = createEventBus<AppEvents>();
  const stop = startShiftLab(bus, lookup);
  return { bus, stop, done: () => vi.waitFor(() => expect(shiftLabLoaded.value).toBe(true)) };
};
type Bus = ReturnType<typeof setup>['bus'];
const place = (bus: Bus, threadId: string, result: 'correct' | 'wrong' = 'correct', lang: LangCode = 'de') =>
  bus.emit('placement', { threadId, lang, result, priorMisses: 0 });
/** Lets the async thread lookup and the save queue finish. */
const settle = () => new Promise((r) => setTimeout(r, 30));
const storedCounts = async () => (await getDB()).get('ruleExposure', 'main');
const storedBook = async () => (await getDB()).get('rulebook', 'main');

describe('counting exposures', () => {
  it('counts one exposure for a correct placement of a form with one rule, and persists it', async () => {
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'one');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-z': 1 }));
    await vi.waitFor(async () => expect(await storedCounts()).toEqual({ counts: { 't-z': 1 } }));
    expect(ruleProgress.exposure('t-z')).toBe(1);
    stop();
  });

  it('counts one exposure per rule for a form with many rules', async () => {
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'many');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-z': 1, 't-tz': 1, 't-ss': 1 }));
    stop();
  });

  it('counts only the rules of the placed language', async () => {
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'many', 'correct', 'nl');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-ss': 1 }));
    stop();
  });

  it('counts a rule listed twice on one form once', async () => {
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'twice');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-z': 1 }));
    stop();
  });

  it('counts nothing for a wrong placement', async () => {
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'many', 'wrong');
    await settle();
    expect(exposureCounts.value).toEqual({});
    expect(await storedCounts()).toBeUndefined();
    stop();
  });

  it('counts nothing for a form with no rules, or a thread that cannot be found', async () => {
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'none');
    place(bus, 'missing-thread');
    await settle();
    expect(exposureCounts.value).toEqual({});
    stop();
  });

  it('ignores an unknown rule id, warns about it once, and still counts the known ones', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'odd');
    place(bus, 'odd');
    place(bus, 'odd');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-z': 3 }));
    const unknownWarnings = warn.mock.calls.filter((c) => c.join(' ').includes('no-such-rule'));
    expect(unknownWarnings).toHaveLength(1);
    stop();
  });

  it('accepts a custom rule check', async () => {
    const bus = createEventBus<AppEvents>();
    const stop = startShiftLab(bus, async (id) => threads[id], (id) => id === 't-ss');
    await vi.waitFor(() => expect(shiftLabLoaded.value).toBe(true));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    place(bus, 'many');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-ss': 1 }));
    stop();
  });

  it('stops counting after unsubscribe', async () => {
    const { bus, stop, done } = setup();
    await done();
    stop();
    place(bus, 'one');
    await settle();
    expect(exposureCounts.value).toEqual({});
  });

  it('survives a thread lookup that fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { bus, stop, done } = setup(async () => {
      throw new Error('no content');
    });
    await done();
    place(bus, 'one');
    await settle();
    expect(exposureCounts.value).toEqual({});
    stop();
  });
});

describe('unlocking', () => {
  it('unlocks a rule exactly at the threshold', async () => {
    const { bus, stop, done } = setup();
    await done();
    for (let i = 1; i < UNLOCK_THRESHOLD; i++) place(bus, 'one');
    await vi.waitFor(() => expect(ruleProgress.exposure('t-z')).toBe(UNLOCK_THRESHOLD - 1));
    expect(ruleProgress.isUnlocked('t-z')).toBe(false);
    expect(unlocked.value.has('t-z')).toBe(false);
    place(bus, 'one');
    await vi.waitFor(() => expect(ruleProgress.isUnlocked('t-z')).toBe(true));
    expect(unlocked.value).toEqual(new Set(['t-z']));
    expect(ruleProgress.unlocked.value).toEqual(new Set(['t-z']));
    stop();
  });

  it('reports zero exposure and locked for a rule never met', () => {
    expect(ruleProgress.exposure('t-z')).toBe(0);
    expect(ruleProgress.isUnlocked('t-z')).toBe(false);
    expect(ruleProgress.isLearned('t-z')).toBe(false);
  });
});

describe('learning', () => {
  it('emits gameRoundComplete for a solved detective rule, and not for an unknown rule', () => {
    const seen: unknown[] = [];
    const unsub = events.on('gameRoundComplete', (e) => seen.push(e));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    ruleProgress.markLearned('t-z');
    ruleProgress.markLearned('no-such-rule');
    unsub();
    expect(seen).toEqual([{ game: 'detective', id: 't-z', correct: true }]);
  });

  it('emits gameRoundComplete for a solved detective rule, and not for an unknown rule', () => {
    const seen: unknown[] = [];
    const unsub = events.on('gameRoundComplete', (e) => seen.push(e));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    ruleProgress.markLearned('t-z');
    ruleProgress.markLearned('no-such-rule');
    unsub();
    expect(seen).toEqual([{ game: 'detective', id: 't-z', correct: true }]);
  });

  it('marks a rule learned and persists it', async () => {
    const { stop, done } = setup();
    await done();
    ruleProgress.markLearned('t-z');
    ruleProgress.markLearned('t-z');
    expect(ruleProgress.isLearned('t-z')).toBe(true);
    expect(ruleProgress.isLearned('t-ss')).toBe(false);
    await vi.waitFor(async () => expect(await storedBook()).toEqual({ learned: ['t-z'] }));
    stop();
  });

  it('ignores an unknown rule id', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { stop, done } = setup();
    await done();
    ruleProgress.markLearned('no-such-rule');
    await settle();
    expect(learned.value.size).toBe(0);
    expect(await storedBook()).toBeUndefined();
    stop();
  });
});

describe('loading and saving', () => {
  it('loads stored counts and learned rules, skipping invalid entries', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const db = await getDB();
    await db.put('ruleExposure', { counts: { 't-z': 2, 't-ss': 'many' } }, 'main');
    await db.put('rulebook', { learned: ['t-tz', 9] }, 'main');
    const { stop, done } = setup();
    await done();
    expect(exposureCounts.value).toEqual({ 't-z': 2 });
    expect(learned.value).toEqual(new Set(['t-tz']));
    stop();
  });

  it('a slow load never overwrites newer counts: stored and new exposures are added', async () => {
    const db = await getDB();
    await db.put('ruleExposure', { counts: { 't-z': 2, 't-ss': 1 } }, 'main');
    await db.put('rulebook', { learned: ['t-tz'] }, 'main');
    const realGet = db.get.bind(db) as (store: string, key: string) => Promise<unknown>;
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    vi.spyOn(db, 'get').mockImplementation((async (store: string, key: string) => {
      await gate;
      return realGet(store, key);
    }) as never);
    const { bus, stop, done } = setup();
    place(bus, 'one');
    ruleProgress.markLearned('t-ss');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-z': 1 }));
    expect(shiftLabLoaded.value).toBe(false);
    release();
    await done();
    expect(exposureCounts.value).toEqual({ 't-z': 3, 't-ss': 1 });
    expect(learned.value).toEqual(new Set(['t-tz', 't-ss']));
    await vi.waitFor(async () => expect(await storedCounts()).toEqual({ counts: { 't-z': 3, 't-ss': 1 } }));
    await vi.waitFor(async () => expect(await storedBook()).toEqual({ learned: ['t-tz', 't-ss'] }));
    stop();
  });

  it('saves run in order, each writing the latest counts', async () => {
    const { bus, stop, done } = setup();
    await done();
    place(bus, 'one');
    place(bus, 'one');
    place(bus, 'many');
    await vi.waitFor(() => expect(exposureCounts.value['t-z']).toBe(3));
    await vi.waitFor(async () => expect(await storedCounts()).toEqual({ counts: exposureCounts.value }));
    stop();
  });

  it('shows an error and never overwrites stored exposure it could not read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await (await getDB()).put('ruleExposure', { oops: true }, 'main');
    const { bus, stop, done } = setup();
    await done();
    expect(shiftLabError.value).toMatch(/exposure/i);
    place(bus, 'one');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-z': 1 }));
    await settle();
    expect(await storedCounts()).toEqual({ oops: true });
    stop();
  });

  it('shows an error and never overwrites a stored rulebook it could not read', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await (await getDB()).put('rulebook', 'garbage', 'main');
    const { stop, done } = setup();
    await done();
    expect(shiftLabError.value).toMatch(/rulebook/i);
    ruleProgress.markLearned('t-z');
    expect(ruleProgress.isLearned('t-z')).toBe(true);
    await settle();
    expect(await storedBook()).toBe('garbage');
    stop();
  });

  it('keeps counts in memory and shows an error when storage refuses a save', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { bus, stop, done } = setup();
    await done();
    const db = await getDB();
    vi.spyOn(db, 'put').mockRejectedValue(new Error('quota'));
    place(bus, 'one');
    await vi.waitFor(() => expect(shiftLabError.value).not.toBeNull());
    expect(exposureCounts.value).toEqual({ 't-z': 1 });
    ruleProgress.markLearned('t-z');
    expect(ruleProgress.isLearned('t-z')).toBe(true);
    stop();
  });

  it('after a refused save, a later save still writes the latest counts', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { bus, stop, done } = setup();
    await done();
    const db = await getDB();
    const put = vi.spyOn(db, 'put').mockRejectedValueOnce(new Error('quota'));
    place(bus, 'one');
    await vi.waitFor(() => expect(shiftLabError.value).not.toBeNull());
    put.mockRestore();
    place(bus, 'one');
    await vi.waitFor(async () => expect(await storedCounts()).toEqual({ counts: { 't-z': 2 } }));
    stop();
  });

  it('keeps counting in memory, with an error, when storage cannot be read, and saves nothing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await getDB();
    vi.spyOn(db, 'get').mockRejectedValue(new Error('denied'));
    const { bus, stop, done } = setup();
    await done();
    expect(shiftLabError.value).not.toBeNull();
    place(bus, 'one');
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-z': 1 }));
    await settle();
    vi.restoreAllMocks(); // so the check below reads the real store
    expect(await storedCounts()).toBeUndefined();
    stop();
  });
});
