import type { CardRecord } from '../contracts/cards';
import type { LangCode, Thread, ThreadTier } from '../contracts/content';
import { cardId } from './scheduler';

/** Bodmer's order for introducing new threads. */
const TIER_ORDER: ThreadTier[] = ['function', 'core', 'drift', 'compound', 'affix'];

export interface PickInput {
  threads: Thread[];
  active: LangCode[];
  cards: ReadonlyMap<string, CardRecord>;
  now: Date;
  /** Thread just played; skipped unless it is the only one. */
  exclude?: string;
}

/**
 * Choose the next thread: due cards first (most overdue), then new threads in Bodmer order,
 * then whichever comes due soonest. Only cards for active languages count. Pure.
 */
export function pickNext({ threads, active, cards, now, exclude }: PickInput): Thread {
  if (threads.length === 0) throw new Error('pickNext: no threads');
  const pool = threads.length > 1 && exclude !== undefined ? threads.filter((t) => t.id !== exclude) : threads;
  const langs = active.filter((l) => l !== 'en');

  const scored = pool.map((thread, order) => {
    const dues = langs
      .map((l) => cards.get(cardId(thread.id, l)))
      .filter((c): c is CardRecord => c !== undefined)
      .map((c) => Date.parse(c.due));
    return { thread, order, due: dues.length ? Math.min(...dues) : null };
  });

  const overdue = scored.filter((s) => s.due !== null && s.due <= now.getTime());
  if (overdue.length) return overdue.reduce((a, b) => (b.due! < a.due! ? b : a)).thread;

  const fresh = scored.filter((s) => s.due === null);
  if (fresh.length) {
    const rank = (s: (typeof fresh)[number]) => TIER_ORDER.indexOf(s.thread.tier) * 1e6 + s.order;
    return fresh.reduce((a, b) => (rank(b) < rank(a) ? b : a)).thread;
  }
  return scored.reduce((a, b) => (b.due! < a.due! ? b : a)).thread;
}
