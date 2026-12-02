import { computed, signal } from '@preact/signals';
import { events, type AppEvents, type EventBus } from '../app/events';
import type { Thread } from '../contracts/content';
import type { RuleProgress } from '../contracts/shiftlab';
import { ruleCatalogue } from '../loom/roundEndRules';
import { getDB } from '../storage';
import { addExposures, isUnlocked, parseExposure, rulesShown, type ExposureCounts } from './exposure';
import { parseRulebook, serialiseRulebook, type Learned } from './rulebook';

const KEY = 'main';

/** How often the learner has met each rule. Updated in memory first, then saved. */
export const exposureCounts = signal<ExposureCounts>({});
/** Rules whose Detective puzzle the learner has finished. */
export const learned = signal<Learned>(new Set());
/** Rule ids with enough exposures for their lab to open. */
export const unlocked = computed<ReadonlySet<string>>(
  () => new Set(Object.keys(exposureCounts.value).filter((id) => isUnlocked(exposureCounts.value, id))),
);
/** True once the stored progress has been read (or failed to), so screens don't flash "locked". */
export const shiftLabLoaded = signal(false);
/** A visible message when rule progress could not be read or saved; null when all is well. */
export const shiftLabError = signal<string | null>(null);

/** Finds a thread by id. Injected so the counter stays pure and tests use fakes. */
export type ThreadLookup = (threadId: string) => Promise<Thread | undefined>;

const catalogueHas = (id: string) => ruleCatalogue.rules.some((r) => r.id === id);

let isKnownRule: (id: string) => boolean = catalogueHas;
/** Stores whose saved data could not be read; nothing is saved over them. */
let exposureBlocked = false;
let rulebookBlocked = false;
const warnedUnknown = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();

export const ruleProgress: RuleProgress = {
  exposure: (id) => exposureCounts.value[id] ?? 0,
  isUnlocked: (id) => isUnlocked(exposureCounts.value, id),
  isLearned: (id) => learned.value.has(id),
  markLearned,
  unlocked,
};

/** Stored counts plus the ones earned before the load finished. */
function sumCounts(stored: ExposureCounts, early: ExposureCounts): ExposureCounts {
  const total: Record<string, number> = { ...stored };
  for (const [id, n] of Object.entries(early)) total[id] = (total[id] ?? 0) + n;
  return total;
}

async function load(): Promise<void> {
  try {
    const db = await getDB();
    const [rawCounts, rawBook] = await Promise.all([db.get('ruleExposure', KEY), db.get('rulebook', KEY)]);
    if (rawCounts !== undefined) {
      const stored = parseExposure(rawCounts);
      if (stored === null) {
        exposureBlocked = true;
        shiftLabError.value = 'Your saved rule exposure is not in a form this version understands.';
      } else exposureCounts.value = sumCounts(stored, exposureCounts.value);
    }
    if (rawBook !== undefined) {
      const stored = parseRulebook(rawBook);
      if (stored === null) {
        rulebookBlocked = true;
        shiftLabError.value = 'Your saved rulebook is not in a form this version understands.';
      } else learned.value = new Set([...stored, ...learned.value]);
    }
  } catch (err) {
    console.error('Could not load rule progress', err);
    exposureBlocked = rulebookBlocked = true;
    shiftLabError.value = 'Your rule progress could not be loaded.';
  } finally {
    shiftLabLoaded.value = true;
  }
}

/** Saves wait for the load and then run one at a time, each writing the latest in-memory value. */
function save(store: 'ruleExposure' | 'rulebook') {
  queue = queue
    .then(async () => {
      if (store === 'ruleExposure') {
        if (exposureBlocked) return; // never overwrite data we could not read
        await (await getDB()).put('ruleExposure', { counts: exposureCounts.value }, KEY);
      } else {
        if (rulebookBlocked) return;
        await (await getDB()).put('rulebook', serialiseRulebook(learned.value), KEY);
      }
    })
    .catch((err) => {
      console.error(`Could not save ${store}`, err);
      shiftLabError.value = 'Your rule progress could not be saved on this device.';
    });
}

function markLearned(ruleId: string): void {
  if (!isKnownRule(ruleId)) {
    console.warn(`Ignoring unknown rule "${ruleId}"`);
    return;
  }
  // every solved puzzle is a finished round, even when the rule was learned before
  events.emit('gameRoundComplete', { game: 'detective', id: ruleId, correct: true });
  if (learned.value.has(ruleId)) return;
  learned.value = new Set(learned.value).add(ruleId);
  save('rulebook');
}

async function countPlacement(threadId: string, lang: Parameters<typeof rulesShown>[1], findThread: ThreadLookup) {
  let thread: Thread | undefined;
  try {
    thread = await findThread(threadId);
  } catch (err) {
    console.error(`Could not look up thread "${threadId}" to count rule exposure`, err);
    return;
  }
  if (!thread) return;
  const known: string[] = [];
  for (const id of rulesShown(thread, lang)) {
    if (isKnownRule(id)) known.push(id);
    else if (!warnedUnknown.has(id)) {
      warnedUnknown.add(id);
      console.warn(`Thread "${thread.id}" is tagged with unknown rule "${id}"; it is not counted`);
    }
  }
  if (known.length === 0) return;
  exposureCounts.value = addExposures(exposureCounts.value, known);
  save('ruleExposure');
}

/**
 * Load stored rule progress and count an exposure to each rule of a correctly placed form.
 * Returns an unsubscribe function.
 */
export function startShiftLab(
  bus: Pick<EventBus<AppEvents>, 'on'>,
  findThread: ThreadLookup,
  isKnown: (id: string) => boolean = catalogueHas,
): () => void {
  isKnownRule = isKnown;
  queue = load();
  return bus.on('placement', (e) => {
    if (e.result === 'correct') void countPlacement(e.threadId, e.lang, findThread);
  });
}

export function resetShiftLabForTests(): void {
  exposureCounts.value = {};
  learned.value = new Set();
  shiftLabLoaded.value = false;
  shiftLabError.value = null;
  isKnownRule = catalogueHas;
  exposureBlocked = rulebookBlocked = false;
  warnedUnknown.clear();
  queue = Promise.resolve();
}

