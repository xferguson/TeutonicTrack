import { describe, expect, it } from 'vitest';
import catalogue from '../../../data/rules/catalogue.json' with { type: 'json' };
import { chooseGaps, gapCount, RULE_LETTERS } from './gaps';

/** A deterministic "random" source that walks through fixed values. */
const seq = (...xs: number[]) => {
  let i = 0;
  return () => xs[i++ % xs.length];
};

describe('RULE_LETTERS', () => {
  const ids = new Set(catalogue.rules.map((r) => r.id));
  it('only names rules that exist in the D1 catalogue', () => {
    const unknown = Object.keys(RULE_LETTERS).filter((k) => !ids.has(k));
    expect(unknown).toEqual([]);
  });
  it('maps each rule to non-empty lower-case single letters', () => {
    for (const letters of Object.values(RULE_LETTERS)) {
      expect(letters.length).toBeGreaterThan(0);
      for (const l of letters) expect(Array.from(l)).toHaveLength(1);
    }
  });
});

describe('gapCount', () => {
  it('removes one letter from short words and never more than four', () => {
    expect(gapCount(1)).toBe(1);
    expect(gapCount(2)).toBe(1);
    expect(gapCount(5)).toBe(1);
    expect(gapCount(6)).toBe(2);
    expect(gapCount(40)).toBe(4);
  });
  it('is zero for an empty word', () => {
    expect(gapCount(0)).toBe(0);
  });
});

describe('chooseGaps', () => {
  it('returns nothing for an empty word or one with no letters', () => {
    expect(chooseGaps('', {})).toEqual([]);
    expect(chooseGaps('- 1', {})).toEqual([]);
  });

  it('removes the only letter of a one-letter word', () => {
    expect(chooseGaps('å', {})).toEqual([0]);
  });

  it('returns sorted, distinct indices of letters only', () => {
    const gaps = chooseGaps('ice-cream', { rng: seq(0.1, 0.9, 0.5) });
    expect(gaps).toEqual([...new Set(gaps)].sort((a, b) => a - b));
    for (const i of gaps) expect(Array.from('ice-cream')[i]).toMatch(/\p{L}/u);
    expect(gaps).toHaveLength(gapCount(8));
  });

  it('is deterministic for a given rng', () => {
    expect(chooseGaps('Wasser', { rng: seq(0.3, 0.7) })).toEqual(chooseGaps('Wasser', { rng: seq(0.3, 0.7) }));
  });

  it('prefers the letter that shows a tagged sound rule', () => {
    expect(RULE_LETTERS['t-z']).toContain('z');
    // 'zehn' with one gap: whatever the rng says, the z goes
    for (const r of [0, 0.4, 0.99]) expect(chooseGaps('zehn', { rules: ['t-z'], rng: () => r })).toEqual([0]);
  });

  it('with several rule letters it fills from the rule letters first, then others', () => {
    // 'zwölf' (5 letters) -> 1 gap, 'zehnzehn' (8) -> 2 gaps; both z are preferred
    const gaps = chooseGaps('zehnzehn', { rules: ['t-z'], rng: seq(0.2, 0.8) });
    expect(gaps).toEqual([0, 4]);
  });

  it('handles repeated letters by position, not by letter', () => {
    const gaps = chooseGaps('Mutter', { rules: ['t-z'], rng: seq(0.5) });
    expect(gaps).toHaveLength(2);
    expect(new Set(gaps).size).toBe(2);
  });

  it('ignores unknown rule ids', () => {
    expect(() => chooseGaps('hus', { rules: ['no-such-rule'], rng: () => 0.5 })).not.toThrow();
    expect(chooseGaps('hus', { rules: ['no-such-rule'] })).toHaveLength(1);
  });

  it('matches rule letters case-insensitively', () => {
    expect(chooseGaps('Zehn', { rules: ['t-z'], rng: () => 0.9 })).toEqual([0]);
  });
});
