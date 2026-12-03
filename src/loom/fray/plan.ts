import type { CardRecord } from '../../contracts/cards';
import type { LangCode, Thread } from '../../contracts/content';
import { cardsLoaded } from '../../srs/cardStore';
import { cardId } from '../../srs/scheduler';
import { chooseGaps, pickDecoys } from './gaps';
import type { FrayPlan } from './round';

/** A card is strong once its memory should last about a week (ts-fsrs stability is in days). */
export const STRONG_STABILITY = 7;
/** ...and has been reviewed more than once, so a learner's first sight of a thread is never frayed. */
const MIN_REPS = 2;
/** ts-fsrs State.Review */
const REVIEW_STATE = 2;

export function isStrong(card: CardRecord | undefined): boolean {
  return card !== undefined && card.state === REVIEW_STATE && card.reps >= MIN_REPS && card.stability >= STRONG_STABILITY;
}

/**
 * Decide whether this thread should come frayed, and how. Pure.
 * Frays the active language whose card is strongest; null when no active card is strong
 * (which includes every thread the learner has not met), and until the stored cards have loaded.
 */
export function planFray(
  thread: Thread,
  active: LangCode[],
  cards: ReadonlyMap<string, CardRecord>,
  rng: () => number = Math.random,
): FrayPlan | null {
  if (!cardsLoaded.peek()) return null;
  const candidates = [...new Set(active)]
    .filter((l) => l !== 'en' && thread.forms[l] !== undefined)
    .map((lang) => ({ lang, card: cards.get(cardId(thread.id, lang)) }))
    .filter((c): c is { lang: LangCode; card: CardRecord } => isStrong(c.card));
  if (candidates.length === 0) return null;
  const best = candidates.reduce((a, b) => (b.card.stability > a.card.stability ? b : a));
  const word = thread.forms[best.lang]!;
  const gaps = chooseGaps(word, { rules: thread.rules?.[best.lang], rng });
  if (gaps.length === 0) return null;
  const chars = Array.from(word);
  const others = Object.entries(thread.forms).filter(([l]) => l !== best.lang).map(([, f]) => f);
  const decoys = pickDecoys(gaps.map((g) => chars[g]), others.join(''), rng);
  return { threadId: thread.id, lang: best.lang, word, gaps, decoys };
}
