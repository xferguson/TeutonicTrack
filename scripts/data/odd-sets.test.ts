import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Thread } from '../../src/contracts/content';
import { validateDrift } from '../../src/drift/schema';
import {
  MAX_SETS,
  MIN_SETS,
  buildOddSets,
  findCandidates,
  formDistance,
  mergeOddSets,
  normalizeForm,
} from './odd-sets.ts';

const thread = (id: string, forms: Thread['forms'], rules?: Thread['rules']): Thread => ({
  id,
  tier: 'core',
  gloss: forms.en,
  forms,
  ...(rules ? { rules } : {}),
});

const CLOUD = thread('cloud', { en: 'cloud', de: 'Wolke', nl: 'wolk', sv: 'moln', da: 'Sky', af: 'wolk', nb: 'sky', is: 'ský' });

const loadAll = (): Thread[] =>
  readdirSync('data/threads')
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(`data/threads/${f}`, 'utf8')) as Thread[]);

describe('normalizeForm', () => {
  it('drops articles, infinitive markers and qualifiers, and folds case and accents', () => {
    expect(normalizeForm('to kill')).toBe('kill');
    expect(normalizeForm('right (correct)')).toBe('right');
    expect(normalizeForm('Fußsohle')).toBe('fusssohle');
    expect(normalizeForm('Dræbe')).toBe('draebe');
    expect(normalizeForm('Himmel')).toBe('himmel');
  });
});

describe('formDistance', () => {
  it('is 0 for the same form and 1 for nothing shared', () => {
    expect(formDistance('Hund', 'hund')).toBe(0);
    expect(formDistance('abc', 'xyz')).toBe(1);
  });
  it('is the edit distance over the longer form', () => {
    expect(formDistance('wolk', 'moln')).toBeCloseTo(0.5);
  });
});

describe('findCandidates', () => {
  it('finds Danish Sky among cloud, Wolke, wolk, moln', () => {
    const [c] = findCandidates([CLOUD]);
    expect(c.odd).toBe('da');
    expect(c.alike.sort()).toEqual(['de', 'en', 'nl', 'sv'].filter((l) => l !== c.omitted).sort());
    expect(c.thread.id).toBe('cloud');
  });

  it('finds nothing when every form is alike', () => {
    expect(findCandidates([thread('hand', { en: 'hand', de: 'Hand', nl: 'hand', sv: 'hand', da: 'hånd' })])).toEqual([]);
  });

  it('finds nothing when two forms are unlike the rest (no single odd one)', () => {
    const t = thread('x', { en: 'water', de: 'Wasser', nl: 'zee', sv: 'hav', da: 'vand' });
    expect(findCandidates([t])).toEqual([]);
  });

  it('never picks a drafted language, as the odd form or as a comparison form', () => {
    const t = thread('y', { en: 'cloud', de: 'Wolke', nl: 'wolk', sv: 'moln', da: 'wolke', af: 'sky', nb: 'sky', is: 'ský' });
    expect(findCandidates([t])).toEqual([]);
    for (const c of findCandidates([CLOUD])) {
      expect(['en', 'de', 'nl', 'sv', 'da']).toContain(c.odd);
      for (const l of c.alike) expect(['en', 'de', 'nl', 'sv', 'da']).toContain(l);
    }
  });

  it('skips threads with a missing language or a multi-word form', () => {
    expect(findCandidates([thread('a', { en: 'cloud', de: 'Wolke', nl: 'wolk', sv: 'moln' })])).toEqual([]);
    expect(findCandidates([thread('b', { en: 'cloud', de: 'Wolke', nl: 'wolk', sv: 'moln', da: 'en sky af regn' })])).toEqual([]);
  });

  it('rejects an odd form that carries a sound-rule tag (it matches English regularly, so it is a cognate)', () => {
    const tagged = thread('cloud', CLOUD.forms, { da: ['s-z'] });
    expect(findCandidates([tagged])).toEqual([]);
  });

  it('is deterministic whatever the input order', () => {
    const threads = loadAll();
    const a = findCandidates(threads).map((c) => c.thread.id);
    const b = findCandidates([...threads].reverse()).map((c) => c.thread.id);
    expect(b).toEqual(a);
  });
});

describe('buildOddSets', () => {
  it('turns the cloud candidate into a valid, unreviewed OddSet with four forms, each language once', () => {
    const [s] = buildOddSets([CLOUD]);
    expect(s.id).toBe('sheet-cloud');
    expect(s.gloss).toBe('cloud');
    expect(s.items).toHaveLength(4);
    expect(new Set(s.items.map((i) => i.lang)).size).toBe(4);
    expect(s.odd).toBe('da');
    expect(s.items.find((i) => i.lang === 'da')?.form).toBe('Sky');
    expect(s.reviewed).toBe(false);
    expect(s.source).toBe('Word sheet, found by spelling (roots not checked); check against Wiktionary: Wolke, wolk, moln, Sky');
    expect(s.reason).toContain('Danish');
    expect(s.reason).toContain('Sky');
    expect(() => validateDrift({ pairs: [], oddSets: [s] })).not.toThrow();
  });

  it('carries each noun\'s gender from the word sheet, where its language has one', () => {
    const [s] = buildOddSets([{ ...CLOUD, gender: { de: 'f', nl: 'c', sv: 'n', da: 'c' } }]);
    expect(s.items).toEqual([
      { lang: 'de', form: 'Wolke', gender: 'f' },
      { lang: 'nl', form: 'wolk', gender: 'c' },
      { lang: 'sv', form: 'moln', gender: 'n' },
      { lang: 'da', form: 'Sky', gender: 'c' },
    ]);
    const written = mergeOddSets(readFileSync('data/drift/drift.json', 'utf8'), [s]);
    expect(written).toContain('{ "lang": "de", "form": "Wolke", "gender": "f" }');
    expect(validateDrift(JSON.parse(written)).oddSets.at(-1)).toEqual(s);
  });

  it('keeps the strongest candidates only, between MIN_SETS and MAX_SETS, and the cut-off is the limits', () => {
    expect(MIN_SETS).toBe(20);
    expect(MAX_SETS).toBeLessThanOrEqual(100);
    const sets = buildOddSets(loadAll());
    expect(sets.length).toBeGreaterThanOrEqual(MIN_SETS);
    expect(sets.length).toBeLessThanOrEqual(MAX_SETS);
    expect(new Set(sets.map((s) => s.id)).size).toBe(sets.length);
    expect(() => validateDrift({ pairs: [], oddSets: sets })).not.toThrow();
    expect(sets.every((s) => !s.reviewed)).toBe(true);
  });

  it('never invents etymology: the reason says only what the forms show', () => {
    for (const s of buildOddSets(loadAll())) expect(s.reason).not.toMatch(/Proto-|Old Norse|Old English|derives|borrowed/i);
  });
});

describe('mergeOddSets', () => {
  const existing = readFileSync('data/drift/drift.json', 'utf8');
  const sets = buildOddSets(loadAll());

  /**
   * The hand-written part of drift.json (every pair and the first eight odd sets), in characters.
   * Pinned before W9; re-pinned once, when the pairs' nouns were given their genders.
   */
  const ORIGINAL_BYTES = 16502;
  const ORIGINAL_SHA256 = '87856e9390ec4595b8eb7876236fa2a2f93a734ee45b2de3e4885232284aeb12';

  it('keeps the hand-written pairs and sets byte-identical', () => {
    const head = mergeOddSets(existing, sets).slice(0, ORIGINAL_BYTES);
    expect(createHash('sha256').update(head).digest('hex')).toBe(ORIGINAL_SHA256);
  });

  it('adds the generated sets after the eight hand-written ones and the whole file validates', () => {
    const out = validateDrift(JSON.parse(mergeOddSets(existing, sets)));
    expect(out.oddSets[0].id).toBe('and-och');
    expect(out.oddSets[7].id).toBe('sea-hav');
    expect(out.oddSets.slice(8)).toEqual(sets);
    expect(out.pairs).toHaveLength(21);
  });

  it('refuses a file with no oddSets array', () => {
    expect(() => mergeOddSets('{ "pairs": [] }', sets)).toThrow(/oddSets/);
  });

  it('is idempotent: merging again replaces the generated sets and changes nothing else', () => {
    const once = mergeOddSets(existing, sets);
    expect(mergeOddSets(once, sets)).toBe(once);
  });
});

describe('data/drift/drift.json', () => {
  it('is exactly what the generator writes (never hand-edited)', () => {
    const file = readFileSync('data/drift/drift.json', 'utf8');
    expect(file).toBe(mergeOddSets(file, buildOddSets(loadAll())));
  });
});
