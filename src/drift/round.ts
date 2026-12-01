import type { LangCode } from '../contracts/content';
import type { DriftPair } from '../contracts/drift';

/** How often a pair was answered, and how often rightly. */
export interface PairProgress {
  seen: number;
  correct: number;
}
export type DriftProgress = Readonly<Record<string, PairProgress>>;
/** Returns a number in [0, 1), like Math.random; injected so order is testable. */
export type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** 0 = never answered, 1 = answered wrongly at least once, 2 = only ever right. */
export function tier(progress: DriftProgress, id: string): number {
  const p = Object.hasOwn(progress, id) ? progress[id] : undefined;
  if (!p || p.seen === 0) return 0;
  return p.correct < p.seen ? 1 : 2;
}

/**
 * The order to play pairs in: unseen first, then those answered wrongly, then the rest,
 * each group shuffled. Only pairs in an active language are used.
 */
export function orderPairs(
  pairs: readonly DriftPair[],
  active: readonly LangCode[],
  progress: DriftProgress,
  random: Random,
): DriftPair[] {
  const usable = pairs.filter((p) => active.includes(p.lang));
  return [0, 1, 2].flatMap((t) =>
    shuffle(
      usable.filter((p) => tier(progress, p.id) === t),
      random,
    ),
  );
}

/** The pair to play next, or null if none is in an active language. Avoids `previousId` unless it is the only one. */
export function nextPair(
  pairs: readonly DriftPair[],
  active: readonly LangCode[],
  progress: DriftProgress,
  random: Random,
  previousId?: string,
): DriftPair | null {
  const order = orderPairs(pairs, active, progress, random);
  return order.find((p) => p.id !== previousId) ?? order[0] ?? null;
}

/** The pair's choices in a random order (the data order always lists the answer first-ish; don't let it). */
export function shuffleChoices(pair: DriftPair, random: Random): string[] {
  return shuffle(pair.choices, random);
}

/** Progress after one answer. Returns a new object. */
export function applyAnswer(progress: DriftProgress, id: string, correct: boolean): DriftProgress {
  const before = Object.hasOwn(progress, id) ? progress[id] : { seen: 0, correct: 0 };
  return { ...progress, [id]: { seen: before.seen + 1, correct: before.correct + (correct ? 1 : 0) } };
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** Validate stored progress. Null if it is not a record at all; invalid entries are dropped with a warning. */
export function parseProgress(raw: unknown): DriftProgress | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const good: [string, PairProgress][] = [];
  let dropped = 0;
  for (const [id, v] of Object.entries(raw)) {
    const p = v as Partial<PairProgress> | null;
    if (typeof p === 'object' && p !== null && isCount(p.seen) && isCount(p.correct) && p.correct <= p.seen) {
      good.push([id, { seen: p.seen, correct: p.correct }]);
    } else dropped++;
  }
  if (dropped > 0) console.warn(`Dropped ${dropped} invalid entries from stored drift progress`, raw);
  return Object.fromEntries(good);
}
