import { describe, expect, it } from 'vitest';
import type { CardRecord } from '../contracts/cards';
import type { Thread } from '../contracts/content';
import { pickNext } from './picker';
import { review } from './scheduler';

const NOW = new Date('2026-12-01T10:00:00Z');
const DAY = 86_400_000;
const t = (id: string, tier: Thread['tier'] = 'core'): Thread => ({ id, tier, gloss: id, forms: { en: id, de: id, nl: id } });
const cardsOf = (...cs: CardRecord[]) => new Map(cs.map((c) => [c.id, c]));
const withDue = (id: string, daysFromNow: number, lang: 'de' | 'nl' = 'de'): CardRecord => ({
  ...review(undefined, { threadId: id, lang, result: 'correct', priorMisses: 0 }, new Date(NOW.getTime() - 30 * DAY)),
  due: new Date(NOW.getTime() + daysFromNow * DAY).toISOString(),
});
const base = { active: ['de', 'nl'] as ('de' | 'nl')[], now: NOW };

describe('pickNext with cards from older content', () => {
  it('ignores cards whose thread is no longer in the list', () => {
    const threads = [t('a'), t('b')];
    expect(pickNext({ ...base, threads, cards: cardsOf(withDue('gone', -9)) }).id).toBe('a');
  });
});

describe('pickNext', () => {
  it('serves the most overdue due thread first', () => {
    const threads = [t('a'), t('b'), t('c')];
    expect(pickNext({ ...base, threads, cards: cardsOf(withDue('b', -1), withDue('c', -5)) }).id).toBe('c');
  });

  it('serves new threads in Bodmer tier order, then list order, when nothing is due', () => {
    const threads = [t('x', 'drift'), t('y', 'function'), t('z', 'function')];
    expect(pickNext({ ...base, threads, cards: cardsOf() }).id).toBe('y');
  });

  it('prefers due over new', () => {
    const threads = [t('new', 'function'), t('old', 'affix')];
    expect(pickNext({ ...base, threads, cards: cardsOf(withDue('old', -1)) }).id).toBe('old');
  });

  it('falls back to the soonest due when nothing is due or new', () => {
    const threads = [t('a'), t('b')];
    expect(pickNext({ ...base, threads, cards: cardsOf(withDue('a', 5), withDue('b', 2)) }).id).toBe('b');
  });

  it('only counts cards for active languages', () => {
    const cards = cardsOf(withDue('a', -3, 'nl'));
    expect(pickNext({ ...base, active: ['de'], threads: [t('b', 'drift'), t('a', 'function')], cards }).id).toBe('a');
    expect(pickNext({ ...base, active: ['de'], threads: [t('b', 'function'), t('a', 'function')], cards }).id).toBe('b');
  });

  it('avoids the thread just played when others exist', () => {
    const threads = [t('a'), t('b')];
    expect(pickNext({ ...base, threads, cards: cardsOf(withDue('a', -9)), exclude: 'a' }).id).toBe('b');
  });

  it('handles a single thread even when excluded', () => {
    expect(pickNext({ ...base, threads: [t('a')], cards: cardsOf(), exclude: 'a' }).id).toBe('a');
  });

  it('throws on no threads', () => {
    expect(() => pickNext({ ...base, threads: [], cards: cardsOf() })).toThrow();
  });
});
