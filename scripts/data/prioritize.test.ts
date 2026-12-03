import { describe, expect, it } from 'vitest';
import { buildBranches, weightedScore, type Zipf } from './prioritize';
import type { Pos, Word } from './wordlist';

const word = (id: string, pos: Pos, category: string): Word =>
  ({ id, pos, category, forms: {} }) as unknown as Word;

describe('weightedScore', () => {
  it('weights languages, giving English the most', () => {
    expect(weightedScore({ en: 6, de: 3 }, { en: 3, de: 1 })).toBeCloseTo((6 * 3 + 3) / 4);
  });

  it('skips languages with no data or a zero reading instead of dragging the score down', () => {
    expect(weightedScore({ en: 5, de: 0, nl: undefined }, { en: 1, de: 1, nl: 1 })).toBe(5);
  });

  it('ignores languages without a weight, such as Afrikaans', () => {
    expect(weightedScore({ en: 4, af: 7 }, { en: 1 })).toBe(4);
  });

  it('is 0 when nothing is known', () => {
    expect(weightedScore({}, { en: 1 })).toBe(0);
  });
});

describe('buildBranches', () => {
  /** n words in one category, scores n..1 so that w1 is the most frequent. */
  const family = (n: number, pos: Pos = 'noun', category = 'family') => {
    const words = Array.from({ length: n }, (_, i) => word(`${pos}-w${i + 1}`, pos, category));
    const freq: Record<string, Zipf> = Object.fromEntries(words.map((w, i) => [w.id, { en: n - i }]));
    return { words, freq };
  };
  const weights = { en: 1 };

  it('returns nothing for no words', () => {
    expect(buildBranches([], {}, weights)).toEqual([]);
  });

  it('puts the most frequent words in the first node of a branch', () => {
    const { words, freq } = family(20);
    const [branch] = buildBranches([...words].reverse(), freq, weights);
    expect(branch.nodes[0].wordIds.slice(0, 3)).toEqual(['noun-w1', 'noun-w2', 'noun-w3']);
    expect(branch.nodes.flatMap((n) => n.wordIds)).toHaveLength(20);
  });

  it('keeps a small category as one node', () => {
    const { words, freq } = family(1);
    expect(buildBranches(words, freq, weights)[0].nodes).toHaveLength(1);
    const seven = family(7);
    expect(buildBranches(seven.words, seven.freq, weights)[0].nodes).toHaveLength(1);
  });

  it.each([8, 15, 16, 23, 31, 100, 383])('sizes nodes between 8 and 15 for %i words', (n) => {
    const { words, freq } = family(n);
    const sizes = buildBranches(words, freq, weights)[0].nodes.map((x) => x.wordIds.length);
    expect(sizes.reduce((a, b) => a + b, 0)).toBe(n);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(15);
  });

  it('puts little words (adverbs) before core words, then ranks themes by frequency', () => {
    const little = family(10, 'adverb', 'time');
    const rare = family(10, 'noun', 'ship');
    const common = family(10, 'noun', 'body');
    const freq: Record<string, Zipf> = { ...little.freq };
    // ship words are rarer than body words
    for (const w of rare.words) freq[w.id] = { en: 2 };
    for (const w of common.words) freq[w.id] = { en: 5 };
    const order = buildBranches([...rare.words, ...common.words, ...little.words], freq, weights).map((b) => b.category);
    expect(order).toEqual(['time', 'body', 'ship']);
  });

  it('is deterministic when scores tie', () => {
    const words = ['b', 'a', 'c'].map((x) => word(`noun-${x}`, 'noun', 'family'));
    const [branch] = buildBranches(words, {}, weights);
    expect(branch.nodes[0].wordIds).toEqual(['noun-a', 'noun-b', 'noun-c']);
  });

  it('gives branches and nodes stable ids', () => {
    const { words, freq } = family(16);
    const [branch] = buildBranches(words, freq, weights);
    expect(branch.id).toBe('core-family');
    expect(branch.nodes.map((n) => n.id)).toEqual(['core-family-1', 'core-family-2']);
  });
});
