import { signal } from '@preact/signals';
import { events, type AppEvents, type EventBus } from '../app/events';
import { getDB } from '../storage';
import { applyAnswer, parseProgress, type DriftProgress } from './round';

const KEY = 'pairs';

/** Seen and correct counts per pair id. Updated in memory first, then saved. */
export const progress = signal<DriftProgress>({});
/** True once the stored progress has been read (or failed to), so the screen doesn't start from nothing. */
export const loaded = signal(false);
/** Why the stored progress could not be used; while set, nothing is saved over it. */
export const loadError = signal<string | null>(null);
/** True while the latest save has failed. */
export const saveError = signal(false);

/** Answers given before the load finished; replayed on top of the stored progress. */
let early: { id: string; correct: boolean }[] = [];
let queue: Promise<unknown> = Promise.resolve();
let loading: Promise<void> | null = null;

async function load(): Promise<void> {
  try {
    const raw = await (await getDB()).get('drift', KEY);
    if (raw === undefined) progress.value = early.reduce((acc, a) => applyAnswer(acc, a.id, a.correct), {});
    else {
      const stored = parseProgress(raw);
      if (stored === null) loadError.value = 'The saved Drift progress is not in a form this version understands.';
      else progress.value = early.reduce((acc, a) => applyAnswer(acc, a.id, a.correct), stored);
    }
  } catch (err) {
    console.error('Could not load Drift progress', err);
    loadError.value = String(err);
  } finally {
    early = [];
    loaded.value = true;
  }
}

/** Read the stored progress once per session; later calls return the same promise. */
export function loadDrift(): Promise<void> {
  if (!loading) {
    loading = load();
    queue = loading; // saves wait for the load
  }
  return loading;
}

function save() {
  // saves wait for the load and then run one at a time, each writing the latest progress
  queue = queue
    .then(async () => {
      if (loadError.value) return; // never overwrite data we could not read
      await (await getDB()).put('drift', progress.value, KEY);
      saveError.value = false;
    })
    .catch((err) => {
      console.error('Could not save Drift progress', err);
      saveError.value = true;
    });
}

/**
 * Record one answer, save it, and announce the finished round so the tapestry and journey can pick it up.
 * Call once per round; the id is namespaced so it can't be mistaken for a Loom thread.
 */
export function answerPair(id: string, correct: boolean, bus: Pick<EventBus<AppEvents>, 'emit'> = events): void {
  if (!loaded.value) early.push({ id, correct });
  progress.value = applyAnswer(progress.value, id, correct);
  save();
  bus.emit('roundComplete', { threadId: `drift:${id}`, misses: correct ? 0 : 1 });
}

export function resetDriftForTests(): void {
  progress.value = {};
  loaded.value = false;
  loadError.value = null;
  saveError.value = false;
  early = [];
  loading = null;
  queue = Promise.resolve();
}
