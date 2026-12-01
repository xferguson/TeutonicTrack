import { signal } from '@preact/signals';
import { events } from '../app/events';
import { getDB } from '../storage';

/** Thread ids the learner has finished a round of. Only ever grows. */
export const completed = signal<ReadonlySet<string>>(new Set());
/** The node the learner last chose, or null. */
export const chosen = signal<string | null>(null);
/** True once loadJourney has finished (even if it failed), so the map doesn't flash from empty. */
export const journeyLoaded = signal(false);
/** A visible message when progress could not be read or saved; null when all is well. */
export const journeyError = signal<string | null>(null);

const COMPLETED_KEY = 'completed';
const CHOSEN_KEY = 'chosen';

/** Set once the learner picks a node, so a slow load can't overwrite the choice. */
let choiceTouched = false;
let queue: Promise<unknown> = Promise.resolve();

const isCleanString = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.trim() === v;

/** Stored finished-thread ids; entries that aren't ids are dropped. Null if it isn't a list at all. */
function parseCompleted(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const ids = raw.filter(isCleanString);
  if (ids.length !== raw.length) console.warn('Dropped invalid entries from stored journey progress', raw);
  return ids;
}

/** Load stored progress. Bad data is skipped with a warning; in-memory changes always win. */
export async function loadJourney(): Promise<void> {
  try {
    const db = await getDB();
    const [rawDone, rawChosen] = await Promise.all([db.get('journey', COMPLETED_KEY), db.get('journey', CHOSEN_KEY)]);
    if (rawDone !== undefined) {
      const ids = parseCompleted(rawDone);
      if (ids === null) console.warn('Ignoring invalid stored journey progress', rawDone);
      else completed.value = new Set([...ids, ...completed.value]);
    }
    if (rawChosen !== undefined && !choiceTouched) {
      if (isCleanString(rawChosen)) chosen.value = rawChosen;
      else console.warn('Ignoring invalid stored journey choice', rawChosen);
    }
  } catch (err) {
    console.error('Could not load journey progress', err);
    journeyError.value = 'Your journey progress could not be loaded.';
  } finally {
    journeyLoaded.value = true;
  }
}

/** Saves run one at a time, each writing the latest in-memory value. */
function save(key: string, read: () => unknown) {
  queue = queue
    .then(async () => {
      const db = await getDB();
      const value = read();
      if (value === null) await db.delete('journey', key);
      else await db.put('journey', value, key);
    })
    .catch((err) => {
      console.error(`Could not save journey ${key}`, err);
      journeyError.value = 'Your journey progress could not be saved on this device.';
    });
}

function markCompleted(threadId: string) {
  if (completed.value.has(threadId)) return;
  completed.value = new Set(completed.value).add(threadId);
  save(COMPLETED_KEY, () => [...completed.value]);
}

/** Make a node the current route; the Loom starts from it. */
export function chooseNode(id: string): void {
  choiceTouched = true;
  chosen.value = id;
  save(CHOSEN_KEY, () => chosen.value);
}

/** Leave the chosen node: the Loom goes back to serving every thread. */
export function clearChosen(): void {
  choiceTouched = true;
  chosen.value = null;
  save(CHOSEN_KEY, () => null);
}

/** Subscribe to finished rounds and load stored progress. Returns an unsubscribe function. */
export function startJourney(): () => void {
  void loadJourney();
  return events.on('roundComplete', (e) => markCompleted(e.threadId));
}

export function resetJourneyForTests(): void {
  completed.value = new Set();
  chosen.value = null;
  journeyLoaded.value = false;
  journeyError.value = null;
  choiceTouched = false;
  queue = Promise.resolve();
}
