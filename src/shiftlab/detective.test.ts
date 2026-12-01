import { describe, expect, it } from 'vitest';
import type { LangCode } from '../contracts/content';
import { ruleCatalogue } from '../loom/roundEndRules';
import { buildPuzzle, eligibleLangs, pickPuzzle, type DetectiveRule, type RuleExample } from './detective';

/** A small deterministic random source (mulberry32). */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ex = (lang: LangCode, en: string, target: string): RuleExample => ({ lang, en, target });
const de = (n: number) => Array.from({ length: n }, (_, i) => ex('de', `en${i}`, `de${i}`));

const rule = (over: Partial<DetectiveRule> = {}): DetectiveRule => ({
  id: 'r',
  languages: ['de', 'nl'],
  examples: [...de(6), ex('nl', 'a', 'A'), ex('nl', 'b', 'B')],
  counterExamples: [ex('de', 'c0', 'cde0'), ex('de', 'c1', 'cde1'), ex('nl', 'cn', 'cnl')],
  ...over,
});

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

describe('eligibleLangs', () => {
  it('lists languages with at least 4 examples, in the rule language order', () => {
    expect(eligibleLangs(rule())).toEqual(['de']);
    expect(eligibleLangs(rule({ examples: [...de(4), ...de(4).map((e) => ({ ...e, lang: 'nl' as const }))] }))).toEqual(['de', 'nl']);
  });

  it('skips a language with only 3 examples, and a rule with none', () => {
    expect(eligibleLangs(rule({ examples: de(3) }))).toEqual([]);
    expect(eligibleLangs(rule({ examples: [] }))).toEqual([]);
  });

  it('ignores examples of languages the rule does not list', () => {
    expect(eligibleLangs(rule({ languages: ['nl'], examples: de(6) }))).toEqual([]);
  });
});

describe('buildPuzzle', () => {
  it('returns null when the language has fewer than 4 examples', () => {
    expect(buildPuzzle(rule({ examples: de(3) }), 'de', seeded(1))).toBeNull();
    expect(buildPuzzle(rule(), 'nl', seeded(1))).toBeNull();
  });

  it('shows 3 or 4 pairs and across seeds shows both counts when there are enough examples', () => {
    const counts = new Set(SEEDS.map((s) => buildPuzzle(rule(), 'de', seeded(s))!.pairs.length));
    expect([...counts].sort()).toEqual([3, 4]);
  });

  it('with exactly 4 examples shows 3 and holds one back', () => {
    const p = buildPuzzle(rule({ examples: de(4) }), 'de', seeded(2))!;
    expect(p.pairs).toHaveLength(3);
    expect(p.prompt).toMatch(/^en\d$/);
  });

  it('offers 4 distinct choices, the answer exactly once, whatever the seed', () => {
    for (const s of SEEDS) {
      const p = buildPuzzle(rule(), 'de', seeded(s))!;
      expect(p.choices).toHaveLength(4);
      expect(new Set(p.choices.map((c) => c.toLowerCase())).size).toBe(4);
      expect(p.choices.filter((c) => c === p.answer)).toHaveLength(1);
    }
  });

  it('asks for the target of a held-back example that is not among the pairs', () => {
    for (const s of SEEDS) {
      const p = buildPuzzle(rule(), 'de', seeded(s))!;
      expect(p.pairs.map((x) => x.en)).not.toContain(p.prompt);
      expect(p.pairs.map((x) => x.target)).not.toContain(p.answer);
      expect(p.answer).toBe(`de${p.prompt.slice(2)}`);
    }
  });

  it('uses only the chosen language for pairs, prompt and distractors', () => {
    const r = rule({ examples: [...de(6), ...de(6).map((e) => ({ ...e, lang: 'nl' as const, target: `nl${e.target}` }))] });
    for (const s of SEEDS) {
      const p = buildPuzzle(r, 'nl', seeded(s))!;
      expect(p.lang).toBe('nl');
      for (const t of [...p.pairs.map((x) => x.target), ...p.choices]) expect(t.startsWith('nl') || t === 'cnl').toBe(true);
    }
  });

  it('draws distractors from the counter-examples first', () => {
    for (const s of SEEDS) {
      const p = buildPuzzle(rule(), 'de', seeded(s))!;
      expect(p.choices).toContain('cde0');
      expect(p.choices).toContain('cde1');
    }
  });

  it('never repeats the answer as a distractor, even when a counter-example equals it (any case)', () => {
    for (const s of SEEDS) {
      const r = rule();
      const p = buildPuzzle(r, 'de', seeded(s))!;
      const dup = rule({ counterExamples: [ex('de', 'x', p.answer.toUpperCase()), ex('de', 'y', 'cde1')] });
      const q = buildPuzzle(dup, 'de', seeded(s))!;
      expect(q.choices).toHaveLength(4);
      expect(q.choices.filter((c) => c.toLowerCase() === q.answer.toLowerCase())).toHaveLength(1);
    }
  });

  it('never repeats a distractor that appears twice in the data', () => {
    const r = rule({ counterExamples: [ex('de', 'x', 'same'), ex('de', 'y', 'same'), ex('de', 'z', 'other')] });
    for (const s of SEEDS) {
      const p = buildPuzzle(r, 'de', seeded(s))!;
      expect(new Set(p.choices).size).toBe(4);
    }
  });

  it('fills from other examples in the language when counter-examples run short', () => {
    const r = rule({ counterExamples: [] });
    for (const s of SEEDS) {
      const p = buildPuzzle(r, 'de', seeded(s))!;
      expect(p.choices).toHaveLength(4);
    }
  });

  it('with only 4 examples and no counter-examples, falls back to the shown forms', () => {
    const p = buildPuzzle(rule({ examples: de(4), counterExamples: [] }), 'de', seeded(5))!;
    expect(p.choices).toHaveLength(4);
    expect(new Set(p.choices).size).toBe(4);
  });

  it('returns null when 3 distinct distractors cannot be found', () => {
    const same = [ex('de', 'a', 'x'), ex('de', 'b', 'x'), ex('de', 'c', 'x'), ex('de', 'd', 'x')];
    expect(buildPuzzle(rule({ examples: same, counterExamples: [] }), 'de', seeded(1))).toBeNull();
  });

  it('is deterministic for a given random source and does not change its input', () => {
    const r = rule();
    const before = JSON.stringify(r);
    expect(buildPuzzle(r, 'de', seeded(9))).toEqual(buildPuzzle(r, 'de', seeded(9)));
    expect(JSON.stringify(r)).toBe(before);
  });

  it('puts the answer in different positions across seeds', () => {
    const spots = new Set(SEEDS.map((s) => {
      const p = buildPuzzle(rule(), 'de', seeded(s))!;
      return p.choices.indexOf(p.answer);
    }));
    expect(spots.size).toBeGreaterThan(1);
  });

  it('works with a random source that always returns 0 or just under 1', () => {
    for (const r of [() => 0, () => 0.999999]) {
      const p = buildPuzzle(rule(), 'de', r)!;
      expect(p.choices).toHaveLength(4);
      expect(p.choices).toContain(p.answer);
    }
  });
});

describe('pickPuzzle', () => {
  it('builds for an eligible language and returns null when none is', () => {
    expect(pickPuzzle(rule(), seeded(1))!.lang).toBe('de');
    expect(pickPuzzle(rule({ examples: de(3) }), seeded(1))).toBeNull();
  });

  it('can pick any eligible language', () => {
    const r = rule({ examples: [...de(5), ...de(5).map((e) => ({ ...e, lang: 'nl' as const }))] });
    const langs = new Set(SEEDS.map((s) => pickPuzzle(r, seeded(s))!.lang));
    expect([...langs].sort()).toEqual(['de', 'nl']);
  });

  it('skips a language whose puzzle cannot be built and uses another', () => {
    const same = Array.from({ length: 4 }, (_, i) => ex('de', `e${i}`, 'x'));
    const r = rule({ examples: [...same, ...de(5).map((e) => ({ ...e, lang: 'nl' as const }))], counterExamples: [] });
    for (const s of SEEDS) expect(pickPuzzle(r, seeded(s))!.lang).toBe('nl');
  });
});

describe('active languages', () => {
  const both = () => rule({ languages: ['de', 'is'], examples: [...de(6), ...de(6).map((e) => ({ ...e, lang: 'is' as const }))] });

  it('eligibleLangs only lists active languages', () => {
    expect(eligibleLangs(both(), ['de'])).toEqual(['de']);
    expect(eligibleLangs(both(), ['is'])).toEqual(['is']);
    expect(eligibleLangs(both(), ['nl'])).toEqual([]);
    expect(eligibleLangs(both(), [])).toEqual([]);
    expect(eligibleLangs(both())).toEqual(['de', 'is']);
  });

  it('with only de active a de/is rule only ever yields de', () => {
    for (const s of SEEDS) expect(pickPuzzle(both(), seeded(s), ['de'])!.lang).toBe('de');
  });

  it('returns null when no covered language is active', () => {
    expect(pickPuzzle(both(), seeded(1), ['nl', 'sv'])).toBeNull();
  });
});

describe('the real catalogue', () => {
  it('builds a valid puzzle for every eligible rule and language', () => {
    let built = 0;
    for (const r of ruleCatalogue.rules as unknown as DetectiveRule[]) {
      for (const lang of eligibleLangs(r)) {
        const p = buildPuzzle(r, lang, seeded(3));
        expect(p, `${r.id}/${lang}`).not.toBeNull();
        expect(p!.choices).toHaveLength(4);
        expect(new Set(p!.choices.map((c) => c.toLowerCase())).size).toBe(4);
        expect(p!.pairs.length).toBeGreaterThanOrEqual(3);
        built++;
      }
    }
    expect(built).toBeGreaterThan(40);
  });

  it('can build a puzzle for ten/zehn style rules (t-z)', () => {
    const r = ruleCatalogue.rules.find((x) => x.id === 't-z') as unknown as DetectiveRule;
    expect(eligibleLangs(r)).toEqual(['de']);
  });
});
