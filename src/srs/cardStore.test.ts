import { afterEach, describe, expect, it, vi } from 'vitest';
import { events } from '../app/events';
import { closeDB, DB_NAME, getDB } from '../storage';
import { cards, cardsLoaded, loadCards, resetCardsForTests, startScheduling, whenCardsLoaded } from './cardStore';
import { cardId } from './scheduler';

afterEach(async () => {
  resetCardsForTests();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const NOW = new Date('2026-12-01T10:00:00Z');
const placement = (threadId = 'water', lang: 'de' | 'nl' = 'de', result: 'correct' | 'wrong' = 'correct') =>
  events.emit('placement', { threadId, lang, result, priorMisses: 0 });
const storedCount = async () => (await getDB()).count('cards');

describe('card store with cards from older content', () => {
  it('loads cards for thread ids the content no longer has, without throwing', async () => {
    const stop = startScheduling(() => NOW);
    placement('gone-from-the-sheet', 'nl');
    await vi.waitFor(async () => expect(await storedCount()).toBe(1));
    stop();
    resetCardsForTests();
    await loadCards();
    expect(cards.value.get(cardId('gone-from-the-sheet', 'nl'))?.reps).toBe(1);
  });
});

describe('card store', () => {
  it('records placement events as cards and persists them', async () => {
    const stop = startScheduling(() => NOW);
    placement();
    expect(cards.value.get(cardId('water', 'de'))?.reps).toBe(1);
    await vi.waitFor(async () => expect(await storedCount()).toBe(1));
    stop();
  });

  it('stops recording after unsubscribe', () => {
    startScheduling(() => NOW)();
    placement();
    expect(cards.value.size).toBe(0);
  });

  it('a load finishing after a review does not clobber it', async () => {
    const stop = startScheduling(() => NOW);
    placement();
    await loadCards();
    expect(cards.value.get(cardId('water', 'de'))?.reps).toBe(1);
    stop();
  });

  it('loads valid stored cards and skips invalid ones with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stop = startScheduling(() => NOW);
    placement('a', 'nl', 'wrong');
    await vi.waitFor(async () => expect(await storedCount()).toBe(1));
    stop();
    await (await getDB()).put('cards', { bogus: true }, 'bad');
    resetCardsForTests();
    await loadCards();
    expect([...cards.value.keys()]).toEqual([cardId('a', 'nl')]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('cardsLoaded is false until the stored cards are read, then true', async () => {
    expect(cardsLoaded.value).toBe(false);
    await loadCards();
    expect(cardsLoaded.value).toBe(true);
  });

  it('whenCardsLoaded loads on demand and resolves with cards in place', async () => {
    const stop = startScheduling(() => NOW);
    placement('a', 'nl');
    await vi.waitFor(async () => expect(await storedCount()).toBe(1));
    stop();
    resetCardsForTests();
    await whenCardsLoaded();
    expect(cardsLoaded.value).toBe(true);
    expect(cards.value.has(cardId('a', 'nl'))).toBe(true);
  });

  it('a failed read still sets cardsLoaded, and whenCardsLoaded reports the failure', async () => {
    const db = await getDB();
    const spy = vi.spyOn(db, 'getAll').mockRejectedValue(new Error('no db'));
    await expect(loadCards()).rejects.toThrow('no db');
    expect(cardsLoaded.value).toBe(true);
    await expect(whenCardsLoaded()).rejects.toThrow('no db');
    spy.mockRestore();
  });
});
