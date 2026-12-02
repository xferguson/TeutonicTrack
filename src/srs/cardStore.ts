import { signal } from '@preact/signals';
import { events } from '../app/events';
import type { CardRecord } from '../contracts/cards';
import type { PlacementEvent } from '../contracts/round';
import { getDB } from '../storage';
import { parseCard, review } from './scheduler';

/** All cards, in memory. Reviews update this first, then persist in order. */
export const cards = signal<ReadonlyMap<string, CardRecord>>(new Map());

/** True once the stored cards have been read, or the read failed (see `whenCardsLoaded`). */
export const cardsLoaded = signal(false);
let loadError: unknown;
let inflight: Promise<void> | null = null;

/** Ids reviewed in this session: a load must never overwrite them. */
const touched = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();

/** Load stored cards. Invalid records are skipped with a warning; newer in-memory reviews win. */
export async function loadCards(): Promise<void> {
  try {
    await readStored();
    loadError = undefined;
  } catch (err) {
    loadError = err;
    throw err;
  } finally {
    cardsLoaded.value = true;
  }
}

/** Resolves once the cards are loaded (starting the load if needed); rejects if the load failed. */
export async function whenCardsLoaded(): Promise<void> {
  if (!cardsLoaded.value) {
    inflight ??= loadCards().finally(() => (inflight = null));
    await inflight;
  } else if (loadError !== undefined) throw loadError;
}

async function readStored(): Promise<void> {
  const stored = await (await getDB()).getAll('cards');
  const merged = new Map(cards.value);
  for (const raw of stored) {
    const card = parseCard(raw);
    if (!card) {
      console.warn('Skipping invalid stored card', raw);
      continue;
    }
    if (!touched.has(card.id)) merged.set(card.id, card);
  }
  cards.value = merged;
}

function record(event: PlacementEvent, now: Date) {
  const next = review(cards.value.get(`${event.threadId}:${event.lang}`), event, now);
  touched.add(next.id);
  cards.value = new Map(cards.value).set(next.id, next);
  // saves run one at a time, each writing the latest in-memory card
  queue = queue
    .then(async () => (await getDB()).put('cards', cards.value.get(next.id)!, next.id))
    .catch((err) => console.error('Could not save card', next.id, err));
}

/**
 * Subscribe to placement events and start loading stored cards. Safe to call repeatedly:
 * returns an unsubscribe function.
 */
export function startScheduling(clock: () => Date = () => new Date()): () => void {
  void loadCards().catch((err) => console.error('Could not load cards', err));
  return events.on('placement', (e) => record(e, clock()));
}

export function resetCardsForTests(): void {
  cards.value = new Map();
  cardsLoaded.value = false;
  loadError = undefined;
  inflight = null;
  touched.clear();
  queue = Promise.resolve();
}
