import { describe, expect, it, vi } from 'vitest';
import type { DriftPair } from '../contracts/drift';
import { applyAnswer, nextPair, orderPairs, parseProgress, shuffleChoices, type DriftProgress } from './round';

const pair = (id: string, lang: DriftPair['lang'] = 'de'): DriftPair => ({
  id,
  lang,
  english: { form: 'deer', meaning: 'an animal with antlers' },
  foreign: { form: 'Tier', meaning: 'an animal' },
  ancestor: 'Proto-Germanic *deuzą',
  choices: ['an animal', 'a deer', 'wild game meat'],
  history: 'h',
  source: 's',
  reviewed: false,
});

const never = () => 0; // always picks the first item: keeps order stable
const ids = (ps: DriftPair[]) => ps.map((p) => p.id);

describe('orderPairs', () => {
  const pairs = [pair('a'), pair('b'), pair('c'), pair('d')];

  it('puts unseen first, then answered wrongly, then the rest', () => {
    const progress: DriftProgress = {
      a: { seen: 1, correct: 1 }, // right
      b: { seen: 2, correct: 1 }, // wrong at least once
      // c unseen
      d: { seen: 1, correct: 1 },
    };
    const order = ids(orderPairs(pairs, ['de'], progress, never));
    expect(order.slice(0, 2)).toEqual(['c', 'b']);
    expect(order.slice(2).sort()).toEqual(['a', 'd']);
  });

  it('uses only pairs in an active language', () => {
    const mixed = [pair('a', 'de'), pair('b', 'nl'), pair('c', 'sv')];
    expect(ids(orderPairs(mixed, ['nl', 'sv'], {}, never)).sort()).toEqual(['b', 'c']);
    expect(orderPairs(mixed, ['af'], {}, never)).toEqual([]);
  });

  it('shuffles within a tier using the injected random source and never loses a pair', () => {
    const rising = (() => {
      let i = 0;
      return () => [0.99, 0.01, 0.5, 0.2][i++ % 4];
    })();
    const first = ids(orderPairs(pairs, ['de'], {}, never));
    const second = ids(orderPairs(pairs, ['de'], {}, rising));
    expect(second).not.toEqual(first);
    expect([...second].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('does not mutate its inputs and handles zero and one pair', () => {
    const copy = [...pairs];
    orderPairs(pairs, ['de'], {}, Math.random);
    expect(pairs).toEqual(copy);
    expect(orderPairs([], ['de'], {}, never)).toEqual([]);
    expect(ids(orderPairs([pair('only')], ['de'], {}, never))).toEqual(['only']);
  });
});

describe('nextPair', () => {
  const pairs = [pair('a'), pair('b')];

  it('picks the first in round order', () => {
    expect(nextPair(pairs, ['de'], { a: { seen: 1, correct: 1 } }, never)?.id).toBe('b');
  });

  it('avoids repeating the previous pair when another is available', () => {
    expect(nextPair(pairs, ['de'], {}, never, 'a')?.id).toBe('b');
  });

  it('repeats the previous pair when it is the only one', () => {
    expect(nextPair([pair('a')], ['de'], {}, never, 'a')?.id).toBe('a');
  });

  it('is null when no pair is in an active language', () => {
    expect(nextPair(pairs, ['nl'], {}, never)).toBeNull();
  });
});

describe('shuffleChoices', () => {
  it('keeps the same three choices', () => {
    const p = pair('a');
    expect([...shuffleChoices(p, Math.random)].sort()).toEqual([...p.choices].sort());
  });

  it('uses the random source and leaves the pair untouched', () => {
    const p = pair('a');
    const out = shuffleChoices(p, () => 0.99);
    expect(out).not.toEqual(shuffleChoices(p, never));
    expect(p.choices).toEqual(['an animal', 'a deer', 'wild game meat']);
  });
});

describe('applyAnswer', () => {
  it('counts a first right answer', () => {
    expect(applyAnswer({}, 'a', true)).toEqual({ a: { seen: 1, correct: 1 } });
  });

  it('counts a wrong answer as seen but not correct', () => {
    expect(applyAnswer({}, 'a', false)).toEqual({ a: { seen: 1, correct: 0 } });
  });

  it('accumulates and leaves other pairs and the input alone', () => {
    const before: DriftProgress = { a: { seen: 1, correct: 0 }, b: { seen: 3, correct: 3 } };
    const after = applyAnswer(before, 'a', true);
    expect(after).toEqual({ a: { seen: 2, correct: 1 }, b: { seen: 3, correct: 3 } });
    expect(before.a).toEqual({ seen: 1, correct: 0 });
  });
});

describe('parseProgress', () => {
  it('accepts a valid record', () => {
    expect(parseProgress({ a: { seen: 2, correct: 1 } })).toEqual({ a: { seen: 2, correct: 1 } });
    expect(parseProgress({})).toEqual({});
  });

  it('is null when it is not a record', () => {
    for (const bad of [null, 3, 'x', [], [1]]) expect(parseProgress(bad)).toBeNull();
  });

  it('drops invalid entries with a warning and keeps the good ones', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const raw = {
      ok: { seen: 1, correct: 1 },
      neg: { seen: -1, correct: 0 },
      frac: { seen: 1.5, correct: 1 },
      more: { seen: 1, correct: 2 },
      text: { seen: '1', correct: 1 },
      extra: 'junk',
      nul: null,
    };
    expect(parseProgress(raw)).toEqual({ ok: { seen: 1, correct: 1 } });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
