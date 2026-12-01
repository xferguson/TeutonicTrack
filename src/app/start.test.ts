import { afterEach, describe, expect, it, vi } from 'vitest';
import { cards, resetCardsForTests } from '../srs/cardStore';
import { completed, resetJourneyForTests } from '../journey/store';
import { activeLangs } from '../settings/store';
import { resetTapestryForTests, rows } from '../tapestry/store';
import type { ContentSource, Thread } from '../contracts/content';
import { exposureCounts, resetShiftLabForTests } from '../shiftlab/store';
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
  resetShiftLabForTests();
  vi.restoreAllMocks();
  await closeDB();
  await new Promise<void>((res, rej) => {
    const r = indexedDB.deleteDatabase(DB_NAME);
    r.onsuccess = () => res();
    r.onerror = () => rej(r.error);
  });
});

const sourceOf = (threads: Thread[]): ContentSource => ({ loadThreads: async () => threads });
const noThreads = sourceOf([]);
const tagged = (rule: string): Thread => ({ id: 'water', tier: 'core', gloss: 'water', forms: { en: 'water', de: 'Wasser' }, rules: { de: [rule] } });

const placement: PlacementEvent = { threadId: 'water', lang: 'de', result: 'correct', priorMisses: 0 };

describe('startApp (real stores, real bus)', () => {
  it('delivers each placement and roundComplete to its subscribers exactly once', async () => {
    activeLangs.value = ['de', 'nl'];
    stop = startApp(noThreads);
    events.emit('placement', placement);
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(cards.value.size).toBe(1);
    expect(completed.value.has('water')).toBe(true);
    expect(rows.value).toHaveLength(1);
  });

  it('stops every subscriber on unsubscribe', async () => {
    stop = startApp(noThreads);
    stop();
    events.emit('placement', placement);
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(cards.value.size).toBe(0);
    expect(completed.value.size).toBe(0);
    expect(rows.value).toHaveLength(0);
  });

  it('does not double-subscribe when called twice', async () => {
    const first = startApp(noThreads);
    const second = startApp(noThreads);
    stop = first;
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(rows.value).toHaveLength(1);
    expect(second).toBe(first);
  });

  it('can start again after being stopped', async () => {
    startApp(noThreads)();
    stop = startApp(noThreads);
    events.emit('roundComplete', { threadId: 'water', misses: 0 });
    expect(rows.value).toHaveLength(1);
  });
});

describe('startApp (rule exposure)', () => {
  it('counts using the injected content source, and not a wrong placement', async () => {
    stop = startApp(sourceOf([tagged('t-ss')]));
    events.emit('placement', { ...placement, result: 'wrong' });
    events.emit('placement', placement);
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-ss': 1 }));
  });

  it('a different source changes what is counted', async () => {
    stop = startApp(sourceOf([tagged('t-tz')]));
    events.emit('placement', placement);
    await vi.waitFor(() => expect(exposureCounts.value).toEqual({ 't-tz': 1 }));
  });
});

describe('startApp (fakes)', () => {
  it('starts each part once and unsubscribes each once', () => {
    const off = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    const deps = {
      startScheduling: vi.fn(() => off[0]),
      startJourney: vi.fn(() => off[1]),
      startTapestry: vi.fn(() => off[2]),
      startShiftLab: vi.fn(() => off[3]),
    };
    const a = startApp(noThreads, deps);
    startApp(noThreads, deps);
    expect(deps.startScheduling).toHaveBeenCalledTimes(1);
    expect(deps.startJourney).toHaveBeenCalledTimes(1);
    expect(deps.startTapestry).toHaveBeenCalledTimes(1);
    expect(deps.startShiftLab).toHaveBeenCalledTimes(1);
    a();
    a();
    off.forEach((fn) => expect(fn).toHaveBeenCalledTimes(1));
  });
});
