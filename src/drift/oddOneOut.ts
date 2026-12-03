import type { LangCode } from '../contracts/content';
import type { OddItem, OddSet } from '../contracts/drift';
import { language } from '../lang/languages';
import { shuffle, type Random } from '../lib/random';
import { tier, type DriftProgress } from './round';

/** How many drift pairs must have been answered correctly before odd one out is offered. */
export const ODD_GATE = 5;

/** Pairs with at least one right answer. */
export function correctPairCount(progress: DriftProgress): number {
  return Object.values(progress).filter((p) => p.correct > 0).length;
}

/** Why odd one out is not offered yet, or null once it is. */
export function oddUnlockReason(progress: DriftProgress): string | null {
  const n = correctPairCount(progress);
  if (n >= ODD_GATE) return null;
  return `Odd one out opens after you answer ${ODD_GATE} pairs correctly in “What does it mean?” (${n} so far).`;
}

/**
 * Sets with at least one non-English form in a language the learner has turned on.
 * English is in every set, so it never decides; the other forms are shown whatever is turned on, for comparison.
 */
export function playableSets(sets: readonly OddSet[], active: readonly LangCode[]): OddSet[] {
  return sets.filter((s) => s.items.some((i) => i.lang !== 'en' && active.includes(i.lang)));
}

/** Unseen sets first, then those answered wrongly, then the rest; each group shuffled. */
export function orderSets(
  sets: readonly OddSet[],
  active: readonly LangCode[],
  progress: DriftProgress,
  random: Random,
): OddSet[] {
  const usable = playableSets(sets, active);
  return [0, 1, 2].flatMap((t) =>
    shuffle(
      usable.filter((s) => tier(progress, s.id) === t),
      random,
    ),
  );
}

/** The set to play next, or null if none is playable. Avoids `previousId` unless it is the only one. */
export function nextSet(
  sets: readonly OddSet[],
  active: readonly LangCode[],
  progress: DriftProgress,
  random: Random,
  previousId?: string,
): OddSet | null {
  const order = orderSets(sets, active, progress, random);
  return order.find((s) => s.id !== previousId) ?? order[0] ?? null;
}

/** The set's forms in a random order (the data order is fixed, so the odd one must not sit in a predictable place). */
export function shuffleItems(set: OddSet, random: Random): OddItem[] {
  return shuffle(set.items, random);
}

export function isOdd(set: OddSet, lang: LangCode): boolean {
  return set.odd === lang;
}

/** The accessible name of an option: the form plus its language, so repeated spellings stay distinct. */
export function optionLabel(item: OddItem): string {
  return `${item.form}, ${language(item.lang).name}`;
}
