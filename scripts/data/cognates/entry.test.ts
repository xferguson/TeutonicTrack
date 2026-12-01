import { describe, expect, it } from 'vitest';
import { slimEntry } from './entry.mjs';

/** A kaikki.org-shaped entry (see entry.mjs for the fields relied on). */
const entry = (overrides: Record<string, unknown> = {}) => ({
  word: 'Haus',
  lang_code: 'de',
  pos: 'noun',
  etymology_templates: [
    { name: 'inh', args: { '1': 'de', '2': 'goh', '3': 'hūs' } },
    { name: 'inh', args: { '1': 'de', '2': 'gmw-pro', '3': '*hūs' } },
    { name: 'inh', args: { '1': 'de', '2': 'gem-pro', '3': '*hūsą' } },
  ],
  senses: [{ glosses: ['house; building'] }],
  ...overrides,
});

describe('slimEntry', () => {
  it('keeps word, language, part of speech and the first gloss', () => {
    const s = slimEntry(entry(), 'de.jsonl');
    expect(s).toMatchObject({ word: 'Haus', lang: 'de', pos: 'noun', gloss: 'house; building' });
  });

  it('reads Proto-Germanic and Proto-West-Germanic roots from inh and der templates, dropping the asterisk', () => {
    const s = slimEntry(entry(), 'de.jsonl');
    expect(s.roots).toEqual(['gmw-pro:hūs', 'gem-pro:hūsą']);
  });

  it('keeps other ancestors (for chain-following) but not as roots', () => {
    const s = slimEntry(entry(), 'de.jsonl');
    expect(s.ancestors).toEqual([{ lang: 'goh', word: 'hūs' }]);
  });

  it('accepts der, inh+ and der+', () => {
    const s = slimEntry(
      entry({
        word: 'huis',
        lang_code: 'af',
        etymology_templates: [{ name: 'der', args: { '1': 'af', '2': 'nl', '3': 'huis' } }],
      }),
      'af.jsonl',
    );
    expect(s.ancestors).toEqual([{ lang: 'nl', word: 'huis' }]);
    const plus = slimEntry(
      entry({ etymology_templates: [{ name: 'inh+', args: { '1': 'de', '2': 'gem-pro', '3': '*a' } }, { name: 'der+', args: { '1': 'de', '2': 'gmw-pro', '3': '*b' } }] }),
      'x',
    );
    expect(plus.roots).toEqual(['gem-pro:a', 'gmw-pro:b']);
  });

  it('ignores other templates and templates about some other language', () => {
    const s = slimEntry(
      entry({
        etymology_templates: [
          { name: 'cog', args: { '1': 'gem-pro', '2': '*x' } },
          { name: 'bor', args: { '1': 'de', '2': 'gem-pro', '3': '*y' } },
          { name: 'inh', args: { '1': 'nl', '2': 'gem-pro', '3': '*z' } },
          { name: 'inh', args: { '1': 'de', '2': 'gem-pro' } },
        ],
      }),
      'x',
    );
    expect(s.roots).toEqual([]);
    expect(s.ancestors).toEqual([]);
  });

  it('handles zero etymologies: missing field, empty list', () => {
    expect(slimEntry(entry({ etymology_templates: undefined }), 'x').roots).toEqual([]);
    expect(slimEntry(entry({ etymology_templates: [] }), 'x').roots).toEqual([]);
  });

  it('handles many etymologies and de-duplicates repeated roots', () => {
    const t = (lemma: string) => ({ name: 'inh', args: { '1': 'de', '2': 'gem-pro', '3': lemma } });
    const s = slimEntry(entry({ etymology_templates: [t('*a'), t('*b'), t('*a')] }), 'x');
    expect(s.roots).toEqual(['gem-pro:a', 'gem-pro:b']);
  });

  it('has a null gloss when there are no senses', () => {
    expect(slimEntry(entry({ senses: undefined }), 'x').gloss).toBeNull();
    expect(slimEntry(entry({ senses: [{}] }), 'x').gloss).toBeNull();
  });

  it('collects translations from the entry and from its senses, skipping placeholders without a word', () => {
    const s = slimEntry(
      entry({
        word: 'house',
        lang_code: 'en',
        translations: [
          { lang_code: 'de', word: 'Haus', sense: 'building' },
          { lang_code: 'nl', sense: 'no word given' },
        ],
        senses: [{ glosses: ['a building'], translations: [{ lang_code: 'sv', word: 'hus' }] }],
      }),
      'en.jsonl',
    );
    expect(s.translations).toEqual([
      { lang: 'de', word: 'Haus' },
      { lang: 'sv', word: 'hus' },
    ]);
  });

  it('fails clearly on a missing word, language or part of speech', () => {
    expect(() => slimEntry(entry({ word: undefined }), 'de.jsonl')).toThrow(/de\.jsonl.*word/);
    expect(() => slimEntry(entry({ lang_code: undefined }), 'de.jsonl')).toThrow(/de\.jsonl.*Haus.*lang_code/);
    expect(() => slimEntry(entry({ pos: 3 }), 'de.jsonl')).toThrow(/de\.jsonl.*Haus.*pos/);
  });

  it('fails clearly when etymology_templates is not a list or a template is malformed', () => {
    expect(() => slimEntry(entry({ etymology_templates: 'x' }), 'de.jsonl')).toThrow(/Haus.*etymology_templates/);
    expect(() => slimEntry(entry({ etymology_templates: [5] }), 'de.jsonl')).toThrow(/Haus.*etymology_templates/);
  });
});
