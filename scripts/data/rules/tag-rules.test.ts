import { describe, expect, it } from 'vitest';
import { loadCatalogue } from './catalogue.mjs';
import type { Catalogue, Normalisation, Side } from './schema.mjs';
import { tagRules } from './tag-rules.mjs';

const shipped = loadCatalogue();

describe('catalogue examples are tagged with their rule', () => {
  for (const rule of shipped.rules) {
    describe(rule.id, () => {
      it.each(rule.examples.map((e) => [e.lang, e.en, e.target]))('%s: %s ↔ %s', (lang, en, target) => {
        expect(tagRules(en, target, lang)).toContain(rule.id);
      });
    });
  }
});

describe('catalogue counter-examples are not tagged with their rule', () => {
  for (const rule of shipped.rules.filter((r) => r.counterExamples?.length)) {
    describe(rule.id, () => {
      it.each(rule.counterExamples!.map((e) => [e.lang, e.en, e.target]))('%s: %s ↔ %s', (lang, en, target) => {
        expect(tagRules(en, target, lang)).not.toContain(rule.id);
      });
    });
  }
});

describe('tagRules on the shipped catalogue', () => {
  it.each([
    ['ten', 'zehn', 'de', ['t-z']],
    ['water', 'Wasser', 'de', ['t-ss']],
    ['apple', 'Apfel', 'de', ['p-pf']],
    ['book', 'Buch', 'de', ['k-ch', 'oo-u']],
    ['house', 'huis', 'nl', ['ou-ui']],
    ['thing', 'ting', 'sv', ['th-t']],
    ['that', 'det', 'sv', ['th-d']],
    ['year', 'år', 'sv', ['ee-aa', 'j-loss']],
    ['book', 'bog', 'da', ['oo-o', 'k-g']],
    ['brother', 'bróðir', 'is', ['th-eth']],
  ])('%s ↔ %s (%s) shows exactly %j', (en, target, lang, expected) => {
    expect(tagRules(en, target, lang)).toEqual(expected);
  });

  it('tags nothing for a pair with no correspondence', () => {
    expect(tagRules('hand', 'Hand', 'de')).toEqual([]);
    expect(tagRules('arm', 'arm', 'sv')).toEqual([]);
  });

  it('tags nothing for words that are not related, even where letters line up', () => {
    expect(tagRules('write', 'skriva', 'sv')).toEqual([]);
    expect(tagRules('chalk', 'Kreide', 'de')).toEqual([]);
    expect(tagRules('smoke', 'Rauch', 'de')).toEqual([]);
    expect(tagRules('outside', 'draussen', 'de')).toEqual([]);
  });

  it('only applies rules to their own languages', () => {
    expect(tagRules('ten', 'zehn', 'nl')).toEqual([]);
    expect(tagRules('ten', 'zehn', 'en')).toEqual([]);
  });

  it('returns ids in catalogue order without duplicates', () => {
    const tags = tagRules('pepper', 'Pfeffer', 'de');
    expect(tags).toEqual(['p-pf', 'p-f']);
    expect(new Set(tags).size).toBe(tags.length);
  });
});

/** A one-rule catalogue for testing the matcher itself. */
const single = (en: Side, target: Side, normalise: Normalisation[] = ['case']): Catalogue => ({
  version: 1,
  rules: [
    {
      id: 'x',
      title: 'x',
      languages: ['de'],
      normalise,
      en,
      target,
      examples: [],
      why: 'x.',
    },
  ],
});

describe('tagRules position handling', () => {
  it('initial matches only at the start of a word', () => {
    const cat = single({ pattern: 't', position: 'initial' }, { pattern: 'z', position: 'initial' });
    expect(tagRules('ten', 'zehn', 'de', cat)).toEqual(['x']);
    expect(tagRules('at', 'az', 'de', cat)).toEqual([]);
    expect(tagRules('ten', 'azn', 'de', cat)).toEqual([]);
  });

  it('final matches only at the end of a word', () => {
    const cat = single({ pattern: 't', position: 'final' }, { pattern: 's', position: 'final' });
    expect(tagRules('it', 'es', 'de', cat)).toEqual(['x']);
    expect(tagRules('eat', 'essen', 'de', cat)).toEqual([]);
    expect(tagRules('ten', 'sen', 'de', cat)).toEqual([]);
  });

  it('medial matches only away from both ends', () => {
    const cat = single({ pattern: 't', position: 'medial' }, { pattern: 'ss', position: 'medial' });
    expect(tagRules('water', 'Wasser', 'de', cat)).toEqual(['x']);
    expect(tagRules('ten', 'Wasser', 'de', cat)).toEqual([]);
    expect(tagRules('it', 'Wasser', 'de', cat)).toEqual([]);
    expect(tagRules('water', 'ssa', 'de', cat)).toEqual([]);
  });

  it('any matches anywhere', () => {
    const cat = single({ pattern: 't', position: 'any' }, { pattern: 's', position: 'any' });
    expect(tagRules('it', 'es', 'de', cat)).toEqual(['x']);
    expect(tagRules('eat', 'essen', 'de', cat)).toEqual(['x']);
  });

  it('requires the two matches to sit after the same number of vowel groups', () => {
    const cat = single({ pattern: 't', position: 'any' }, { pattern: 'z', position: 'any' });
    expect(tagRules('water', 'wazer', 'de', cat)).toEqual(['x']);
    // English t after one vowel group, target z after none or two.
    expect(tagRules('water', 'zawer', 'de', cat)).toEqual([]);
    expect(tagRules('water', 'wazerez', 'de', cat)).toEqual(['x']);
    expect(tagRules('water', 'waerez', 'de', cat)).toEqual([]);
  });

  it('treats an initial y before a vowel as a consonant', () => {
    const cat = single({ pattern: 'e', position: 'any' }, { pattern: 'e', position: 'any' });
    // "yes": the e opens the first vowel group, so it lines up with the e of "es".
    // Read as a vowel, y would put the e after one group.
    expect(tagRules('yes', 'es', 'de', cat)).toEqual(['x']);
  });

  it('treats a medial y before a vowel as a consonant', () => {
    const cat = single({ pattern: 'n', position: 'any' }, { pattern: 'n', position: 'any' });
    // "beyond": n after two vowel groups (e, o), not one merged "eyo".
    expect(tagRules('beyond', 'bajond', 'de', cat)).toEqual(['x']);
    expect(tagRules('beyond', 'bond', 'de', cat)).toEqual([]);
    // "lawyer": r after two groups (a, e).
    const r = single({ pattern: 'r', position: 'any' }, { pattern: 'r', position: 'any' });
    expect(tagRules('lawyer', 'laier', 'de', r)).toEqual([]);
    expect(tagRules('lawyer', 'lajer', 'de', r)).toEqual(['x']);
  });

  it('treats a y before a consonant or at the end as a vowel', () => {
    const cat = single({ pattern: 'g', position: 'any' }, { pattern: 'g', position: 'any' });
    expect(tagRules('hygge', 'hagge', 'de', cat)).toEqual(['x']);
  });
});

describe('tagRules normalisation', () => {
  it('folds case only when the rule says so', () => {
    const folding = single({ pattern: 't', position: 'initial' }, { pattern: 'z', position: 'initial' });
    const strict = single({ pattern: 't', position: 'initial' }, { pattern: 'z', position: 'initial' }, []);
    expect(tagRules('Ten', 'Zehn', 'de', folding)).toEqual(['x']);
    expect(tagRules('Ten', 'Zehn', 'de', strict)).toEqual([]);
    expect(tagRules('ten', 'zehn', 'de', strict)).toEqual(['x']);
  });

  it('folds diacritics only when the rule says so', () => {
    const folding = single({ pattern: 'u', position: 'any' }, { pattern: 'u', position: 'any' }, ['diacritics']);
    const strict = single({ pattern: 'u', position: 'any' }, { pattern: 'u', position: 'any' }, []);
    expect(tagRules('hus', 'hús', 'de', folding)).toEqual(['x']);
    expect(tagRules('hus', 'hús', 'de', strict)).toEqual([]);
  });

  it('keeps letters such as ø, æ, þ and ð when folding diacritics', () => {
    const cat = single({ pattern: 'o', position: 'any' }, { pattern: 'o', position: 'any' }, ['diacritics']);
    expect(tagRules('bod', 'bød', 'de', cat)).toEqual([]);
    expect(tagRules('bod', 'böd', 'de', cat)).toEqual(['x']);
  });
});
