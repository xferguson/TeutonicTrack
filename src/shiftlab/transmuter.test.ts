import { describe, expect, it } from 'vitest';
import type { LangCode } from '../contracts/content';
import { ruleCatalogue } from '../loom/roundEndRules';
import { locateRule } from '../../scripts/data/rules/match-rule.mjs';
import { tagRules } from '../../scripts/data/rules/tag-rules.mjs';
import type { RuleExample } from './detective';
import {
  buildSteps,
  buildTransmuter,
  explainingRules,
  isRight,
  MIN_LEARNED,
  transmuterGate,
  type TransmuterRule,
} from './transmuter';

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
const SEEDS = Array.from({ length: 80 }, (_, i) => i + 1);

const ex = (lang: LangCode, en: string, target: string): RuleExample => ({ lang, en, target });

const rule = (id: string, enP: string, targetP: string, languages: LangCode[], examples: RuleExample[], over: Partial<TransmuterRule> = {}): TransmuterRule => ({
  id,
  title: `Rule ${id}`,
  why: `why ${id}`,
  languages,
  examples,
  en: { pattern: enP, position: 'any' },
  target: { pattern: targetP, position: 'any' },
  normalise: ['case'],
  ...over,
});

// t -> z, p -> pf, th -> d (de, nl), th -> t (sv): small synthetic rules over real-looking words.
const TZ = rule('tz', 't', 'z', ['de'], [ex('de', 'ten', 'zehn'), ex('de', 'two', 'zwei'), ex('de', 'tin', 'Zinn')]);
const PPF = rule('ppf', 'p', 'pf', ['de'], [ex('de', 'pan', 'Pfanne'), ex('de', 'pound', 'Pfund'), ex('de', 'pepper', 'Pfeffer')]);
const THD = rule('thd', 'th', 'd', ['de', 'nl'], [ex('de', 'three', 'drei'), ex('nl', 'three', 'drie'), ex('de', 'thing', 'Ding')]);
const THT = rule('tht', 'th', 't', ['sv'], [ex('sv', 'three', 'tre'), ex('sv', 'thing', 'ting')]);
const ALL = [TZ, PPF, THD, THT];
const ALL_LANGS: LangCode[] = ['de', 'nl', 'af', 'sv', 'nb', 'da', 'is'];

describe('locateRule on Transmuter rules', () => {
  it('finds the changed letters in both forms', () => {
    expect(locateRule(TZ, 'ten', 'zehn')).toEqual({ en: { start: 0, end: 1 }, target: { start: 0, end: 1 } });
    expect(locateRule(PPF, 'pan', 'Pfanne')).toEqual({ en: { start: 0, end: 1 }, target: { start: 0, end: 2 } });
    expect(locateRule(THD, 'three', 'drei')).toEqual({ en: { start: 0, end: 2 }, target: { start: 0, end: 1 } });
  });

  it('is null when either side does not match', () => {
    expect(locateRule(TZ, 'ten', 'Haus')).toBeNull();
    expect(locateRule(TZ, 'house', 'zehn')).toBeNull();
  });

  it('pairs matches that sit in the same syllable', () => {
    // t at 0 and 2 in "tat"; the z that lines up with the first t is at 0, not at the last syllable
    expect(locateRule(TZ, 'tat', 'zaz')).toEqual({ en: { start: 0, end: 1 }, target: { start: 0, end: 1 } });
    // en t is in the second vowel group, target z only in the first: no corresponding place
    expect(locateRule(TZ, 'ata', 'zab')).toBeNull();
  });

  it('honours the position of each side', () => {
    const initial = rule('i', 'f', 'v', ['nl'], [], { en: { pattern: 'f', position: 'initial' } });
    expect(locateRule(initial, 'fish', 'vis')).not.toBeNull();
    expect(locateRule(initial, 'life', 'vie')).toBeNull();
  });

  it('folds case, and diacritics when the rule says so, and reports spans on the written form', () => {
    const folding = rule('f', 'o', 'u', ['de'], [], { normalise: ['case', 'diacritics'] });
    expect(locateRule(folding, 'Sob', 'Süb')).toEqual({ en: { start: 1, end: 2 }, target: { start: 1, end: 2 } });
    // without the folding the capital and the umlaut do not match the plain patterns
    const plain = rule('p', 'o', 'u', ['de'], [], { normalise: [] });
    expect(locateRule(plain, 'Sob', 'Süb')).toBeNull();
  });
});

describe('the catalogue', () => {
  const rules = ruleCatalogue.rules as unknown as TransmuterRule[];

  it('is explained exactly as the data tagger explains it, for every example', () => {
    for (const r of rules) {
      for (const e of [...r.examples, ...(r.counterExamples ?? [])]) {
        const mine = explainingRules(rules, e.lang, e.en, e.target).map((x) => x.id);
        expect(mine, `${e.lang} ${e.en} ${e.target}`).toEqual(tagRules(e.en, e.target, e.lang));
      }
    }
  });

  it('explains water as t to ss and three as th to d in German', () => {
    expect(explainingRules(rules, 'de', 'water', 'Wasser').map((r) => r.id)).toContain('t-ss');
    expect(explainingRules(rules, 'de', 'three', 'drei').map((r) => r.id)).toContain('th-d');
  });
});

describe('explainingRules', () => {
  it('lists the rules that apply in that language, and no others', () => {
    expect(explainingRules(ALL, 'de', 'ten', 'zehn').map((r) => r.id)).toEqual(['tz']);
    expect(explainingRules(ALL, 'de', 'three', 'drei').map((r) => r.id)).toEqual(['thd']);
    // the th->t rule matches "three/tre" but only in Swedish
    expect(explainingRules(ALL, 'sv', 'three', 'tre').map((r) => r.id)).toEqual(['tht']);
    expect(explainingRules(ALL, 'de', 'three', 'tre').map((r) => r.id)).toEqual([]);
  });
});

describe('buildTransmuter', () => {
  const owns = (p: NonNullable<ReturnType<typeof buildTransmuter>>, learned: TransmuterRule[]) =>
    p.branches.every((b) => learned.some((r) => r.examples.some((e) => e.lang === b.lang && e.en === p.word && e.target === b.target)));

  it('never builds from an unlearned rule: every pair and tile belongs to a learned rule', () => {
    const learned = [TZ, PPF];
    for (const seed of SEEDS) {
      const p = buildTransmuter(learned, ALL_LANGS, seeded(seed))!;
      expect(p).not.toBeNull();
      expect(owns(p, learned)).toBe(true);
      for (const b of p.branches) for (const t of b.tiles) expect(learned.map((r) => r.id)).toContain(t);
    }
  });

  it('the answer is exactly the learned rules that explain the pair, and every answer is a tile', () => {
    for (const seed of SEEDS) {
      const p = buildTransmuter(ALL, ALL_LANGS, seeded(seed))!;
      for (const b of p.branches) {
        const explained = explainingRules(ALL, b.lang, p.word, b.target).map((r) => r.id);
        expect([...b.answer].sort()).toEqual([...explained].sort());
        expect(b.answer.length).toBeGreaterThan(0);
        for (const a of b.answer) expect(b.tiles).toContain(a);
      }
    }
  });

  it('adds up to two distractors, distinct, none of which explains the pair', () => {
    const many = [TZ, PPF, THD, THT, rule('x', 'k', 'ch', ['de'], [ex('de', 'make', 'machen')]), rule('y', 'd', 't', ['de'], [ex('de', 'day', 'Tag')])];
    for (const seed of SEEDS) {
      const p = buildTransmuter(many, ALL_LANGS, seeded(seed))!;
      for (const b of p.branches) {
        expect(new Set(b.tiles).size).toBe(b.tiles.length);
        const distractors = b.tiles.filter((t) => !b.answer.includes(t));
        expect(distractors.length).toBeGreaterThanOrEqual(1);
        expect(distractors.length).toBeLessThanOrEqual(2);
        const explained = explainingRules(many, b.lang, p.word, b.target).map((r) => r.id);
        for (const d of distractors) expect(explained).not.toContain(d);
      }
    }
  });

  it('prefers distractors from the same language over other languages', () => {
    const de1 = rule('d1', 'k', 'ch', ['de'], [ex('de', 'make', 'machen')]);
    const de2 = rule('d2', 'd', 't', ['de'], [ex('de', 'day', 'Tag')]);
    const learned = [TZ, de1, de2, THT];
    for (const seed of SEEDS) {
      const p = buildTransmuter(learned, ['de'], seeded(seed))!;
      for (const b of p.branches) {
        const distractors = b.tiles.filter((t) => !b.answer.includes(t));
        expect(distractors).not.toContain('tht');
        expect(distractors).toHaveLength(2);
      }
    }
  });

  it('falls back to a rule of another language when the same language has no other', () => {
    for (const seed of SEEDS) {
      const p = buildTransmuter([TZ, THT], ['de', 'sv'], seeded(seed))!;
      for (const b of p.branches) expect(b.tiles).toHaveLength(2);
    }
  });

  it('offers only active languages', () => {
    for (const seed of SEEDS) {
      const p = buildTransmuter(ALL, ['nl'], seeded(seed))!;
      expect(p.branches.map((b) => b.lang)).toEqual(['nl']);
      expect(p.word).toBe('three');
    }
    expect(buildTransmuter(ALL, [], seeded(1))).toBeNull();
    expect(buildTransmuter([TZ, PPF], ['nl', 'sv'], seeded(1))).toBeNull();
  });

  it('ignores an example whose language the rule does not list', () => {
    const odd = rule('odd', 't', 'z', ['de'], [ex('nl', 'ten', 'zehn')]);
    expect(buildTransmuter([odd, PPF], ['nl'], seeded(1))).toBeNull();
  });

  it('ignores an example the rule does not actually explain', () => {
    const bad = rule('bad', 't', 'z', ['de'], [ex('de', 'house', 'Haus')]);
    for (const seed of SEEDS) {
      const p = buildTransmuter([bad, PPF], ['de'], seeded(seed))!;
      expect(p.word).not.toBe('house');
      expect(p.branches[0].answer).toEqual(['ppf']);
    }
    expect(buildTransmuter([bad, rule('bad2', 'k', 'g', ['de'], [ex('de', 'sky', 'Himmel')])], ['de'], seeded(1))).toBeNull();
  });

  it('does not take a pair from a rule that lists it in a language it does not cover, even if another rule explains it', () => {
    const odd = rule('odd', 't', 'z', ['de'], [ex('nl', 'ten', 'zehn')]);
    const nlTz = rule('nltz', 't', 'z', ['nl'], [ex('nl', 'two', 'zwei')]);
    for (const seed of SEEDS) {
      const p = buildTransmuter([odd, nlTz, PPF], ['nl'], seeded(seed))!;
      expect(p.word).toBe('two');
    }
  });

  it('does not take a pair from a rule whose own patterns do not explain it, even if another rule does', () => {
    const stray = rule('stray', 't', 'z', ['de'], [ex('de', 'pan', 'Pfanne')]);
    const ppf = rule('ppf2', 'p', 'pf', ['de'], [ex('de', 'pound', 'Pfund')]);
    for (const seed of SEEDS) {
      const p = buildTransmuter([stray, ppf], ['de'], seeded(seed))!;
      expect(p.word).toBe('pound');
    }
  });

  it('branches into every active language that has the word, at most three, one per language', () => {
    let sawThree = false;
    for (const seed of SEEDS) {
      const p = buildTransmuter([THD, THT], ALL_LANGS, seeded(seed))!;
      const langs = p.branches.map((b) => b.lang);
      expect(new Set(langs).size).toBe(langs.length);
      expect(langs.length).toBeLessThanOrEqual(3);
      if (p.word === 'three') {
        expect([...langs].sort()).toEqual(['de', 'nl', 'sv']);
        sawThree = true;
        const byLang = Object.fromEntries(p.branches.map((b) => [b.lang, b]));
        expect(byLang.de.target).toBe('drei');
        expect(byLang.nl.target).toBe('drie');
        expect(byLang.sv.target).toBe('tre');
        expect(byLang.sv.answer).toEqual(['tht']);
        expect(byLang.de.answer).toEqual(['thd']);
      }
    }
    expect(sawThree).toBe(true);
  });

  it('caps the branches at three even when more languages have the word', () => {
    const wide = rule('wide', 'th', 'd', ['de', 'nl', 'af', 'da'], (['de', 'nl', 'af', 'da'] as LangCode[]).map((l) => ex(l, 'three', 'dr')));
    let saw = false;
    for (const seed of SEEDS) {
      const p = buildTransmuter([wide, TZ], ALL_LANGS, seeded(seed))!;
      if (p.word !== 'three') continue;
      saw = true;
      expect(p.branches).toHaveLength(3);
    }
    expect(saw).toBe(true);
  });

  it('skips a pair that every learned rule explains, as there would be nothing to tell apart', () => {
    const both = rule('both', 't', 'z', ['de'], [ex('de', 'ten', 'zehn')]);
    expect(buildTransmuter([TZ, both], ['de'], seeded(1))).toBeNull();
  });

  it('is null with nothing learned', () => {
    expect(buildTransmuter([], ALL_LANGS, seeded(1))).toBeNull();
  });

  it('is repeatable for a given random source and varies between sources', () => {
    expect(buildTransmuter(ALL, ALL_LANGS, seeded(5))).toEqual(buildTransmuter(ALL, ALL_LANGS, seeded(5)));
    const words = new Set(SEEDS.map((s) => buildTransmuter(ALL, ALL_LANGS, seeded(s))!.word));
    expect(words.size).toBeGreaterThan(2);
  });

  it('puts the answer tiles in different places', () => {
    const firsts = new Set(SEEDS.map((s) => buildTransmuter([TZ, PPF], ['de'], seeded(s))!.branches[0].tiles[0]));
    expect(firsts.size).toBe(2);
  });

  it('works over real catalogue rules', () => {
    const rules = ruleCatalogue.rules as unknown as TransmuterRule[];
    const learned = rules.filter((r) => r.id === 't-ss' || r.id === 'th-d');
    for (const seed of SEEDS) {
      const p = buildTransmuter(learned, ALL_LANGS, seeded(seed))!;
      expect(p).not.toBeNull();
      for (const b of p.branches) {
        expect(explainingRules(learned, b.lang, p.word, b.target).map((r) => r.id).sort()).toEqual([...b.answer].sort());
      }
    }
  });
});

describe('buildSteps', () => {
  it('shows the changed letters in both forms, one step per rule', () => {
    expect(buildSteps(ALL, 'ten', 'zehn', ['tz'])).toEqual([
      {
        ruleId: 'tz',
        from: 't',
        to: 'z',
        en: [
          { text: 't', changed: true },
          { text: 'en', changed: false },
        ],
        target: [
          { text: 'z', changed: true },
          { text: 'ehn', changed: false },
        ],
      },
    ]);
  });

  it('keeps the case of the written forms and splits around a middle change', () => {
    const [step] = buildSteps(ALL, 'pepper', 'Pfeffer', ['ppf']);
    expect(step.en.map((s) => s.text).join('')).toBe('pepper');
    expect(step.target.map((s) => s.text).join('')).toBe('Pfeffer');
    expect(step.en.find((s) => s.changed)?.text).toBe('p');
    expect(step.target.find((s) => s.changed)?.text).toBe('Pf');
  });

  it('gives a step per requested rule in the order asked, and skips ids that do not explain the pair', () => {
    const two = rule('t2', 'e', 'e', ['de'], []);
    const steps = buildSteps([TZ, two], 'ten', 'zehn', ['t2', 'tz', 'nope', 'ppf']);
    expect(steps.map((s) => s.ruleId)).toEqual(['t2', 'tz']);
    expect(buildSteps(ALL, 'ten', 'zehn', [])).toEqual([]);
  });

  it('the highlighted letters are exactly the letters the rule changes', () => {
    for (const r of [TZ, PPF, THD]) {
      for (const e of r.examples) {
        const [step] = buildSteps([r], e.en, e.target, [r.id]);
        const change = locateRule(r, e.en, e.target)!;
        expect(step.en.filter((s) => s.changed).map((s) => s.text).join('')).toBe(e.en.slice(change.en.start, change.en.end));
        expect(step.target.filter((s) => s.changed).map((s) => s.text).join('')).toBe(e.target.slice(change.target.start, change.target.end));
        expect(step.from).toBe(e.en.slice(change.en.start, change.en.end));
        expect(step.to).toBe(e.target.slice(change.target.start, change.target.end));
      }
    }
  });
});

describe('isRight', () => {
  const branch = { lang: 'de' as LangCode, target: 'x', answer: ['a', 'b'], tiles: ['a', 'b', 'c'] };
  it('is true for exactly the answer, in any order', () => {
    expect(isRight(branch, ['a', 'b'])).toBe(true);
    expect(isRight(branch, ['b', 'a'])).toBe(true);
  });
  it('is false for a missing, an extra or a wrong tile, or nothing', () => {
    expect(isRight(branch, ['a'])).toBe(false);
    expect(isRight(branch, ['a', 'b', 'c'])).toBe(false);
    expect(isRight(branch, ['a', 'c'])).toBe(false);
    expect(isRight(branch, [])).toBe(false);
  });
});

describe('transmuterGate', () => {
  it('needs two learned rules, and says how many there are', () => {
    expect(MIN_LEARNED).toBe(2);
    expect(transmuterGate([], ALL_LANGS)).toEqual({ open: false, reason: 'Learn 2 rules in the Detective to open the Transmuter. You have learned 0.' });
    expect(transmuterGate([TZ], ALL_LANGS)).toEqual({ open: false, reason: 'Learn 2 rules in the Detective to open the Transmuter. You have learned 1.' });
  });

  it('opens at exactly two, and beyond', () => {
    expect(transmuterGate([TZ, PPF], ALL_LANGS)).toEqual({ open: true });
    expect(transmuterGate([TZ, PPF, THD], ALL_LANGS)).toEqual({ open: true });
  });

  it('says which languages to switch on when none of the learned rules can be played', () => {
    expect(transmuterGate([TZ, PPF], ['nl'])).toEqual({ open: false, reason: 'Switch on German in Settings to play the Transmuter.' });
    expect(transmuterGate([TZ, THD], ['sv'])).toEqual({ open: false, reason: 'Switch on German or Dutch in Settings to play the Transmuter.' });
  });

  it('says there is no puzzle when the data cannot make one', () => {
    const both = rule('both', 't', 'z', ['de'], [ex('de', 'ten', 'zehn')]);
    expect(transmuterGate([TZ, both], ['de'])).toEqual({ open: false, reason: 'No puzzle for your learned rules yet.' });
  });
});
