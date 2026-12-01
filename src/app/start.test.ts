import { afterEach, describe, expect, it, vi } from 'vitest';
import { cards, resetCardsForTests } from '../srs/cardStore';
import { completed, resetJourneyForTests } from '../journey/store';
import { activeLangs } from '../settings/store';
import { resetTapestryForTests, rows } from '../tapestry/store';
import { closeDB, DB_NAME } from '../storage';
import type { PlacementEvent } from '../contracts/round';
import { events } from './events';
import { startApp } from './start';

let stop: (() => void) | undefined;

afterEach(async () => {
  stop?.();
  stop = undefined;
  resetCardsForTests();
  resetJourneyForTests();
  resetTapestryForTests();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const placement: PlacementEvent = { threadId: 'water', lang: 'de', result: 'correct', priorMisses: 0 };

describe('startApp (real stores, real bus)', () => {
  it('delivers each placement and roundComplete to its subscribers exactly once', async () => {
    activeLangs.value = ['de', 'nl'];
    stop = startApp();
    events.emit('placement', placement);
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(cards.value.size).toBe(1);
    expect(completed.value.has('water')).toBe(true);
    expect(rows.value).toHaveLength(1);
  });

  it('stops every subscriber on unsubscribe', async () => {
    stop = startApp();
    stop();
    events.emit('placement', placement);
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(cards.value.size).toBe(0);
    expect(completed.value.size).toBe(0);
    expect(rows.value).toHaveLength(0);
  });

  it('does not double-subscribe when called twice', async () => {
    const first = startApp();
    const second = startApp();
    stop = first;
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(rows.value).toHaveLength(1);
    expect(second).toBe(first);
  });

  it('can start again after being stopped', async () => {
    startApp()();
    stop = startApp();
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(rows.value).toHaveLength(1);
  });
});

describe('startApp (fakes)', () => {
  it('starts each part once and unsubscribes each once', () => {
    const off = [vi.fn(), vi.fn(), vi.fn()];
    const deps = {
      startScheduling: vi.fn(() => off[0]),
      startJourney: vi.fn(() => off[1]),
      startTapestry: vi.fn(() => off[2]),
    };
    const a = startApp(deps);
    startApp(deps);
    expect(deps.startScheduling).toHaveBeenCalledTimes(1);
    expect(deps.startJourney).toHaveBeenCalledTimes(1);
    expect(deps.startTapestry).toHaveBeenCalledTimes(1);
    a();
    a();
    off.forEach((fn) => expect(fn).toHaveBeenCalledTimes(1));
  });
});
