import { beforeEach, describe, expect, it } from 'vitest';
import type { CardRecord } from '../../contracts/cards';
import type { Thread } from '../../contracts/content';
import { cardsLoaded } from '../../srs/cardStore';
import { newCard } from '../../srs/scheduler';
import { isStrong, planFray, STRONG_STABILITY } from './plan';

const NOW = new Date('2026-12-01T10:00:00Z');
const thread: Thread = {
  id: 'ten',
  tier: 'core',
  gloss: 'ten',
  forms: { en: 'ten', de: 'zehn', nl: 'tien', sv: 'tio' },
  rules: { de: ['t-z'] },
};

function strong(lang: 'de' | 'nl' | 'sv', over: Partial<CardRecord> = {}): CardRecord {
  return { ...newCard('ten', lang, NOW), state: 2, reps: 4, stability: STRONG_STABILITY + 5, ...over };
}
const deck = (...cs: CardRecord[]) => new Map(cs.map((c) => [c.id, c]));

describe('isStrong', () => {
  it('needs a reviewed card with high stability', () => {
    expect(isStrong(strong('de'))).toBe(true);
  });
  it('is false for no card, a new card, or a card still being learned', () => {
    expect(isStrong(undefined)).toBe(false);
    expect(isStrong(newCard('ten', 'de', NOW))).toBe(false);
    expect(isStrong(strong('de', { state: 1 }))).toBe(false);
    expect(isStrong(strong('de', { state: 3 }))).toBe(false);
  });
  it('is false below the stability threshold or after a single review', () => {
    expect(isStrong(strong('de', { stability: STRONG_STABILITY - 1 }))).toBe(false);
    expect(isStrong(strong('de', { reps: 1 }))).toBe(false);
  });
});

beforeEach(() => {
  cardsLoaded.value = true;
});

describe('planFray', () => {
  const rng = () => 0.5;

  it('does not fray until the cards have loaded, then frays a strong card in the first round', () => {
    cardsLoaded.value = false;
    expect(planFray(thread, ['en', 'de'], deck(strong('de')), rng)).toBeNull();
    cardsLoaded.value = true;
    expect(planFray(thread, ['en', 'de'], deck(strong('de')), rng)).not.toBeNull();
  });

  it('never frays a thread the learner has not met', () => {
    expect(planFray(thread, ['en', 'de', 'nl'], new Map(), rng)).toBeNull();
  });

  it('never frays a thread seen once, however its card looks', () => {
    const c = strong('de', { reps: 1 });
    expect(planFray(thread, ['en', 'de'], deck(c), rng)).toBeNull();
  });

  it('frays the strongest language among the active ones', () => {
    const plan = planFray(thread, ['en', 'de', 'nl'], deck(strong('de', { stability: 20 }), strong('nl', { stability: 60 })), rng)!;
    expect(plan.lang).toBe('nl');
    expect(plan.word).toBe('tien');
    expect(plan.threadId).toBe('ten');
    expect(plan.gaps.length).toBeGreaterThan(0);
  });

  it('only counts cards for active languages that the thread has a form for', () => {
    expect(planFray(thread, ['en', 'nl'], deck(strong('de')), rng)).toBeNull();
    expect(planFray(thread, ['en', 'da'], deck(strong('de')), rng)).toBeNull();
  });

  it('removes the tagged rule letter first', () => {
    const plan = planFray(thread, ['en', 'de'], deck(strong('de')), rng)!;
    expect(plan.word).toBe('zehn');
    expect(plan.gaps).toEqual([0]);
  });

  it('adds two decoy letters that are never a missing letter, drawn from the thread other forms', () => {
    const plan = planFray(thread, ['en', 'de', 'nl'], deck(strong('de')), rng)!;
    expect(plan.decoys).toHaveLength(2);
    const missing = plan.gaps.map((g) => Array.from(plan.word)[g].toLowerCase());
    for (const d of plan.decoys) {
      expect(missing).not.toContain(d.toLowerCase());
      expect(Object.values(thread.forms).join('')).toContain(d);
    }
  });

  it('still finds decoys when the thread has only one other form', () => {
    const tiny: Thread = { id: 'ten', tier: 'core', gloss: 'ten', forms: { en: 'a', de: 'a' } };
    const plan = planFray(tiny, ['en', 'de'], deck(strong('de')), rng)!;
    expect(plan.decoys).toHaveLength(2);
    expect(plan.decoys).not.toContain('a');
  });

  it('is null when the active set is English only', () => {
    expect(planFray(thread, ['en'], deck(strong('de')), rng)).toBeNull();
  });

  it('is null when the word has no letters to remove', () => {
    const odd: Thread = { ...thread, forms: { en: 'ten', de: '--' } };
    expect(planFray(odd, ['en', 'de'], deck(strong('de')), rng)).toBeNull();
  });
});
