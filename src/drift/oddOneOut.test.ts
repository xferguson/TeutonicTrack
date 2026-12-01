import { describe, expect, it } from 'vitest';
import type { OddSet } from '../contracts/drift';
import { correctPairCount, isOdd, nextSet, ODD_GATE, oddUnlockReason, optionLabel, orderSets, playableSets, shuffleItems } from './oddOneOut';
import type { DriftProgress } from './round';

const set = (id: string, langs: OddSet['items'][number]['lang'][] = ['en', 'de', 'nl', 'sv'], odd = langs[3]): OddSet => ({
  id,
  gloss: 'g',
  items: langs.map((lang) => ({ lang, form: `${id}-${lang}` })),
  odd,
  reason: 'r',
  source: 's',
  reviewed: false,
});

const never = () => 0; // always picks the first index: shuffle becomes a left rotation
const ids = (xs: OddSet[]) => xs.map((s) => s.id);
const right = (n: number): DriftProgress =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}`, { seen: 1, correct: 1 }]));

describe('the gate', () => {
  it('is five pairs answered correctly', () => {
    expect(ODD_GATE).toBe(5);
  });

  it('counts pairs with at least one right answer, once each', () => {
    const p: DriftProgress = {
      a: { seen: 9, correct: 9 },
      b: { seen: 3, correct: 1 },
      c: { seen: 4, correct: 0 }, // never right
      d: { seen: 0, correct: 0 },
    };
    expect(correctPairCount(p)).toBe(2);
    expect(correctPairCount({})).toBe(0);
  });

  it('is locked at four and open at five, and says how far along the learner is', () => {
    expect(oddUnlockReason(right(4))).toMatch(/5 pairs/);
    expect(oddUnlockReason(right(4))).toMatch(/4 so far/);
    expect(oddUnlockReason({})).toMatch(/0 so far/);
    expect(oddUnlockReason(right(5))).toBeNull();
    expect(oddUnlockReason(right(9))).toBeNull();
  });
});

describe('playableSets', () => {
  it('keeps sets with at least one non-English form in an active language', () => {
    const sets = [set('a'), set('b', ['en', 'de', 'sv', 'is'], 'is'), set('c', ['en', 'nl', 'sv', 'is'], 'is')];
    expect(ids(playableSets(sets, ['de']))).toEqual(['a', 'b']);
    expect(ids(playableSets(sets, ['is']))).toEqual(['b', 'c']);
    expect(ids(playableSets(sets, ['de', 'nl']))).toEqual(['a', 'b', 'c']);
  });

  it('does not count English: it is in every set', () => {
    expect(playableSets([set('a')], ['en'])).toEqual([]);
    expect(playableSets([set('a')], ['af'])).toEqual([]);
    expect(playableSets([], ['de'])).toEqual([]);
  });
});

describe('orderSets', () => {
  const sets = [set('a'), set('b'), set('c'), set('d')];

  it('puts unseen first, then answered wrongly, then the rest', () => {
    const progress: DriftProgress = {
      a: { seen: 1, correct: 1 },
      b: { seen: 2, correct: 1 },
      d: { seen: 1, correct: 1 },
    };
    const order = ids(orderSets(sets, ['en', 'de', 'nl', 'sv'], progress, never));
    expect(order.slice(0, 2)).toEqual(['c', 'b']);
    expect(order.slice(2).sort()).toEqual(['a', 'd']);
  });

  it('uses only active-language sets', () => {
    const mixed = [set('a'), set('b', ['en', 'de', 'sv', 'is'], 'is')];
    expect(ids(orderSets(mixed, ['nl'], {}, never))).toEqual(['a']);
    expect(orderSets(mixed, ['af'], {}, never)).toEqual([]);
  });

  it('shuffles within a group using the injected random source', () => {
    const all = ['en', 'de', 'nl', 'sv'] as const;
    expect(ids(orderSets(sets, all, {}, never))).toEqual(['b', 'c', 'd', 'a']);
    expect(ids(orderSets(sets, all, {}, () => 0.999))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('copes with zero and one set', () => {
    expect(orderSets([], ['en'], {}, never)).toEqual([]);
    expect(ids(orderSets([set('a')], ['en', 'de', 'nl', 'sv'], {}, never))).toEqual(['a']);
  });
});

describe('nextSet', () => {
  const all = ['en', 'de', 'nl', 'sv'] as const;
  it('avoids the previous set unless it is the only one', () => {
    const sets = [set('a'), set('b')];
    expect(nextSet(sets, all, {}, never, 'a')?.id).toBe('b');
    expect(nextSet(sets, all, {}, never, 'b')?.id).toBe('a');
    expect(nextSet([set('a')], all, {}, never, 'a')?.id).toBe('a');
  });

  it('is null when no set is playable', () => {
    expect(nextSet([set('a')], ['af'], {}, never)).toBeNull();
    expect(nextSet([], all, {}, never)).toBeNull();
  });
});

describe('shuffleItems and isOdd', () => {
  const s = set('a', ['en', 'de', 'nl', 'sv'], 'nl');

  it('returns every item exactly once, in the order the random source gives', () => {
    const out = shuffleItems(s, never);
    expect(out.map((i) => i.lang)).toEqual(['de', 'nl', 'sv', 'en']);
    expect(shuffleItems(s, () => 0.999).map((i) => i.lang)).toEqual(['en', 'de', 'nl', 'sv']);
  });

  it('does not change the set', () => {
    shuffleItems(s, never);
    expect(s.items.map((i) => i.lang)).toEqual(['en', 'de', 'nl', 'sv']);
  });

  it('marks only the odd language as odd', () => {
    expect(s.items.filter((i) => isOdd(s, i.lang)).map((i) => i.lang)).toEqual(['nl']);
  });
});

describe('optionLabel', () => {
  it('names the form and its language', () => {
    expect(optionLabel({ lang: 'sv', form: 'och' })).toBe('och, Swedish');
  });

  it('is unique for every option in a set, even when a spelling repeats across languages', () => {
    const repeated: OddSet = {
      ...set('city'),
      items: [
        { lang: 'en', form: 'town' },
        { lang: 'de', form: 'Stadt' },
        { lang: 'nl', form: 'stad' },
        { lang: 'sv', form: 'stad' },
      ],
    };
    const labels = repeated.items.map(optionLabel);
    expect(new Set(labels).size).toBe(4);
  });
});
