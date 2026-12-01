import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildFunctionThreads } from './build.mjs';
import { functionEntry } from './entry.mjs';
import { loadFunctionEntries } from './load.mjs';

const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'en.jsonl');

const entry = (raw: Record<string, unknown>) => functionEntry({ lang_code: 'en', ...raw }, 'test.jsonl');

describe('buildFunctionThreads: edges', () => {
  it('handles zero entries', () => {
    const { bySubclass, report } = buildFunctionThreads([]);
    expect(bySubclass).toEqual({});
    expect(report).toEqual({ noTranslations: [], missingGloss: [], missingLangs: {}, unsubclassedAdverbs: 0 });
  });

  it('builds one thread for one entry, with English meaning and form', () => {
    const { bySubclass } = buildFunctionThreads([
      entry({ word: 'And', pos: 'conj', senses: [{ glosses: ['joins'] }], translations: [{ lang_code: 'de', word: 'und' }] }),
    ]);
    expect(bySubclass).toEqual({
      conjunction: [{ id: 'and', tier: 'function', gloss: 'joins', forms: { en: 'And', de: 'und' } }],
    });
  });

  it('takes the first translation per language and ignores unknown languages', () => {
    const { bySubclass } = buildFunctionThreads([
      entry({
        word: 'you',
        pos: 'pron',
        translations: [
          { lang_code: 'de', word: 'du' },
          { lang_code: 'de', word: 'ihr' },
          { lang_code: 'fr', word: 'tu' },
        ],
      }),
    ]);
    expect(bySubclass.pronoun?.[0]?.forms).toEqual({ en: 'you', de: 'du' });
  });

  it('skips a function word with no translations and reports it', () => {
    const { bySubclass, report } = buildFunctionThreads([entry({ word: 'unto', pos: 'prep' })]);
    expect(bySubclass).toEqual({});
    expect(report.noTranslations).toEqual(['unto']);
  });

  it('falls back to the word for a missing gloss and reports it', () => {
    const { bySubclass, report } = buildFunctionThreads([
      entry({ word: 'of', pos: 'prep', translations: [{ lang_code: 'de', word: 'von' }] }),
    ]);
    expect(bySubclass.preposition?.[0]?.gloss).toBe('of');
    expect(report.missingGloss).toEqual(['of']);
  });

  it('merges duplicate entries of the same word and subclass', () => {
    const { bySubclass } = buildFunctionThreads([
      entry({ word: 'in', pos: 'prep', translations: [{ lang_code: 'de', word: 'in' }] }),
      entry({ word: 'in', pos: 'prep', senses: [{ glosses: ['inside'] }], translations: [{ lang_code: 'de', word: 'drin' }, { lang_code: 'nl', word: 'in' }] }),
    ]);
    expect(bySubclass.preposition).toEqual([
      { id: 'in', tier: 'function', gloss: 'inside', forms: { en: 'in', de: 'in', nl: 'in' } },
    ]);
  });

  it('counts plain adverbs that no subclass claims', () => {
    const { report } = buildFunctionThreads([entry({ word: 'perhaps', pos: 'adv', translations: [{ lang_code: 'de', word: 'vielleicht' }] })]);
    expect(report.unsubclassedAdverbs).toBe(1);
  });
});

describe('buildFunctionThreads: the hand-made fixture', () => {
  let result: ReturnType<typeof buildFunctionThreads>;
  beforeAll(async () => {
    result = buildFunctionThreads(await loadFunctionEntries(fixture));
  });

  it('groups threads by subclass, only for subclasses that have any', () => {
    expect(Object.keys(result.bySubclass)).toEqual([
      'pronoun', 'article', 'preposition', 'conjunction', 'auxiliary', 'modal', 'negation', 'quantifier', 'numeral', 'adverb-time', 'adverb-place', 'adverb-manner',
    ]);
  });

  it('sorts each subclass alphabetically, ignoring case', () => {
    expect(result.bySubclass.pronoun?.map((t) => t.id)).toEqual(['i', 'that', 'we', 'what', 'who', 'you']);
  });

  it('gives a word in several subclasses one thread each, with distinct ids', () => {
    expect(result.bySubclass.conjunction?.map((t) => t.id)).toEqual(['and', 'that-conjunction']);
    expect(result.bySubclass.conjunction?.[1]?.forms.de).toBe('dass');
    expect(result.bySubclass.pronoun?.find((t) => t.id === 'that')?.forms.de).toBe('das');
  });

  it('makes can a modal only, not also an auxiliary', () => {
    expect(result.bySubclass.modal?.map((t) => t.id)).toEqual(['can']);
    expect(result.bySubclass.auxiliary?.map((t) => t.id)).toEqual(['be']);
  });

  it('leaves out open-class words and unmatched adverbs', () => {
    const ids = Object.values(result.bySubclass).flat().map((t) => t.id);
    expect(ids).not.toContain('house');
    expect(ids).not.toContain('perhaps');
    expect(ids).not.toContain('unto');
  });

  it('reports the gaps', () => {
    expect(result.report.noTranslations).toEqual(['unto']);
    expect(result.report.missingGloss).toEqual(['of']);
    expect(result.report.unsubclassedAdverbs).toBe(1);
    expect(result.report.missingLangs.af).toBeGreaterThan(0);
    expect(result.report.missingLangs.de).toBeUndefined();
  });

  it('emits only Thread-shaped objects with the function tier', () => {
    for (const t of Object.values(result.bySubclass).flat()) {
      expect(t.tier).toBe('function');
      expect(t.gloss).not.toBe('');
      expect(typeof t.forms.en).toBe('string');
    }
  });
});
