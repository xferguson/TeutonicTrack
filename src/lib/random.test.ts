import { describe, expect, it } from 'vitest';
import { shuffle, type Random } from './random';

/** A small deterministic generator (mulberry32). */
function seeded(seed: number): Random {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('shuffle', () => {
  it('returns an empty list for an empty list', () => {
    expect(shuffle([], Math.random)).toEqual([]);
  });

  it('returns a copy of a single item', () => {
    const one = ['a'];
    const out = shuffle(one, Math.random);
    expect(out).toEqual(['a']);
    expect(out).not.toBe(one);
  });

  it('is deterministic for a seeded random', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(shuffle(items, seeded(42))).toEqual(shuffle(items, seeded(42)));
  });

  it('is a permutation and never mutates its input', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    const copy = [...items];
    const out = shuffle(items, seeded(7));
    expect(items).toEqual(copy);
    expect([...out].sort((a, b) => a - b)).toEqual(copy);
  });

  it('actually reorders for some seed', () => {
    const items = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(shuffle(items, seeded(1))).not.toEqual(items);
  });

  it('stays in range even if random returns 1', () => {
    expect(shuffle([1, 2, 3], () => 1)).toHaveLength(3);
  });
});
