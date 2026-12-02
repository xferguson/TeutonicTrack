import { describe, expect, it } from 'vitest';
import type { PlacementEvent } from '../contracts/round';
import { HINT_AFTER_MISSES } from '../loom/hints';
import { cardId, newCard, parseCard, ratingFor, review } from './scheduler';

const NOW = new Date('2026-12-01T10:00:00Z');
const ev = (over: Partial<PlacementEvent> = {}): PlacementEvent => ({
  threadId: 'water',
  lang: 'de',
  result: 'correct',
  priorMisses: 0,
  ...over,
});

describe('ratingFor', () => {
  it('first try is good, after misses is hard, wrong is again', () => {
    expect(ratingFor(ev())).toBe('good');
    expect(ratingFor(ev({ priorMisses: HINT_AFTER_MISSES }))).toBe('hard');
    expect(ratingFor(ev({ result: 'wrong' }))).toBe('again');
  });

  it('one miss without a hint is still good: Hard needs a hint actually shown', () => {
    expect(ratingFor(ev({ priorMisses: HINT_AFTER_MISSES - 1 }))).toBe('good');
    expect(ratingFor(ev({ priorMisses: HINT_AFTER_MISSES + 1 }))).toBe('hard');
  });
});

describe('review', () => {
  it('creates a card for a new thread × language', () => {
    const c = review(undefined, ev(), NOW);
    expect(c.id).toBe(cardId('water', 'de'));
    expect(c.reps).toBe(1);
    expect(new Date(c.due).getTime()).toBeGreaterThan(NOW.getTime());
  });

  it('good pushes the due date further than again', () => {
    const good = review(undefined, ev(), NOW);
    const again = review(undefined, ev({ result: 'wrong' }), NOW);
    expect(new Date(good.due).getTime()).toBeGreaterThan(new Date(again.due).getTime());
  });

  it('does not mutate the previous card', () => {
    const first = review(undefined, ev(), NOW);
    const snapshot = JSON.stringify(first);
    review(first, ev(), new Date(NOW.getTime() + 86_400_000));
    expect(JSON.stringify(first)).toBe(snapshot);
  });
});

describe('parseCard', () => {
  it('round-trips through JSON', () => {
    const c = review(undefined, ev(), NOW);
    expect(parseCard(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it('accepts a new card', () => {
    expect(parseCard(newCard('water', 'de', NOW))).not.toBeNull();
  });

  it('rejects malformed data', () => {
    const c = newCard('water', 'de', NOW);
    const bads = [null, 'x', 3, {}, { ...c, due: 'nope' }, { ...c, lang: 'xx' }, { ...c, stability: 'a' }, { ...c, state: 9 }, { ...c, id: 'other' }];
    for (const bad of bads) expect(parseCard(bad)).toBeNull();
  });
});
