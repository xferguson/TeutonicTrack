import { describe, expect, it } from 'vitest';
import { loadCatalogue } from './catalogue.mjs';
import { parseCatalogue, TARGET_LANGS, validateCatalogue } from './schema.mjs';

/** A minimal valid rule; tests break one field at a time. */
const rule = (overrides: Record<string, unknown> = {}) => ({
  id: 'x-y',
  title: 'English x ↔ y',
  languages: ['de'],
  normalise: ['case'],
  en: { pattern: 'x', position: 'any' },
  target: { pattern: 'y', position: 'any' },
  examples: [
    { lang: 'de', en: 'ax', target: 'ay' },
    { lang: 'de', en: 'bx', target: 'by' },
    { lang: 'de', en: 'cx', target: 'cy' },
  ],
  why: 'X became y. Nobody noticed.',
  ...overrides,
});
const catalogue = (...rules: unknown[]) => ({ version: 1, rules });
const errorsFor = (r: unknown) => validateCatalogue(catalogue(r));

describe('validateCatalogue', () => {
  it('accepts a well-formed catalogue', () => {
    expect(validateCatalogue(catalogue(rule()))).toEqual([]);
  });

  it('accepts the shipped catalogue', () => {
    expect(validateCatalogue(loadCatalogue())).toEqual([]);
  });

  it('rejects things that are not catalogues', () => {
    expect(validateCatalogue(null)).not.toEqual([]);
    expect(validateCatalogue([])).not.toEqual([]);
    expect(validateCatalogue({ version: 2, rules: [] })).not.toEqual([]);
    expect(validateCatalogue({ version: 1, rules: {} })).not.toEqual([]);
  });

  it('rejects missing or non-kebab-case ids', () => {
    expect(errorsFor(rule({ id: undefined })).join()).toMatch(/\.id: missing/);
    expect(errorsFor(rule({ id: 'TZ' })).join()).toMatch(/kebab-case/);
    expect(errorsFor(rule({ id: 't_z' })).join()).toMatch(/kebab-case/);
  });

  it('rejects duplicate ids', () => {
    expect(validateCatalogue(catalogue(rule(), rule())).join()).toMatch(/duplicate id/);
  });

  it('does not report rules without ids as duplicates of each other', () => {
    const errors = validateCatalogue(catalogue(rule({ id: undefined }), rule({ id: undefined }), rule({ id: 3 })));
    expect(errors.join()).toMatch(/\.id: missing/);
    expect(errors.join()).not.toMatch(/duplicate id/);
  });

  it('rejects an empty title', () => {
    expect(errorsFor(rule({ title: '' })).join()).toMatch(/title/);
  });

  it('rejects unknown languages, English and duplicates', () => {
    expect(errorsFor(rule({ languages: [] })).join()).toMatch(/languages/);
    expect(errorsFor(rule({ languages: ['fr'] })).join()).toMatch(/fr/);
    expect(errorsFor(rule({ languages: ['en'] })).join()).toMatch(/unknown target language en\b/);
    expect(errorsFor(rule({ languages: ['de', 'de'] })).join()).toMatch(/duplicate/);
  });

  it('rejects unknown normalisations', () => {
    expect(errorsFor(rule({ normalise: ['stemming'] })).join()).toMatch(/normalise/);
  });

  it('rejects bad patterns and positions', () => {
    expect(errorsFor(rule({ en: { pattern: '(', position: 'any' } })).join()).toMatch(/en\.pattern/);
    expect(errorsFor(rule({ target: { pattern: 'a*', position: 'any' } })).join()).toMatch(/empty/);
    expect(errorsFor(rule({ en: { pattern: 'x', position: 'middle' } })).join()).toMatch(/position/);
    expect(errorsFor(rule({ target: undefined })).join()).toMatch(/target/);
  });

  it('rejects malformed examples and examples in other languages', () => {
    const [a, b] = rule().examples;
    expect(errorsFor(rule({ examples: [a, b, { lang: 'de', en: '', target: 'y' }] })).join()).toMatch(/examples/);
    expect(errorsFor(rule({ examples: [a, b, { lang: 'nl', en: 'x', target: 'y' }] })).join()).toMatch(/nl/);
  });

  it('requires at least three examples per language', () => {
    const [a, b] = rule().examples;
    expect(errorsFor(rule({ examples: [a, b] })).join()).toMatch(/at least 3/);
  });

  it('rejects malformed counter-examples', () => {
    expect(errorsFor(rule({ counterExamples: [{ lang: 'de', en: 'x' }] })).join()).toMatch(/counterExamples/);
  });

  it('requires a short why of one or two sentences', () => {
    expect(errorsFor(rule({ why: '' })).join()).toMatch(/why/);
    expect(errorsFor(rule({ why: 'One. Two. Three.' })).join()).toMatch(/why/);
  });

  it('does not count common abbreviations as sentence ends in why', () => {
    expect(errorsFor(rule({ why: 'Some words, e.g. ten, changed. Others, i.e. the rest, did not.' }))).toEqual([]);
    expect(errorsFor(rule({ why: 'Compare cf. Dutch, etc. and vs. Danish. Fine.' }))).toEqual([]);
    expect(errorsFor(rule({ why: 'One, e.g. this. Two. Three.' })).join()).toMatch(/why/);
  });

  it('rejects unknown fields', () => {
    expect(errorsFor(rule({ quote: 'from a book' })).join()).toMatch(/quote/);
  });
});

describe('parseCatalogue', () => {
  it('returns a valid catalogue and throws on an invalid one', () => {
    expect(parseCatalogue(catalogue(rule())).rules).toHaveLength(1);
    expect(() => parseCatalogue(catalogue(rule({ id: 'Bad' })))).toThrow(/kebab-case/);
  });
});

describe('shipped catalogue coverage', () => {
  const { rules } = loadCatalogue();
  const ids = rules.map((r) => r.id);

  it.each([
    // High German consonant shift
    't-z', 't-tz', 't-ss', 'p-pf', 'p-f', 'k-ch', 'd-t', 'th-d',
    // Family-wide and English palatalisation
    'th-t', 'th-thorn', 'th-eth', 'y-g', 'ay-ag', 'ch-k', 'sh-sch', 'sh-sk', 'v-b', 'dge-gg',
    // Vowels
    'ou-au', 'ou-ui', 'ou-u', 'ou-u-acute', 'o-ei', 'o-ee', 'o-e', 'oo-u', 'oo-oe', 'oo-o', 'oo-o-acute',
    'i-ei', 'i-ij', 'i-y', 'i-i', 'i-i-acute',
    // Scandinavian and umlaut
    'j-loss', 'nk-kk', 'umlaut-e-ae',
  ])('includes %s', (id) => {
    expect(ids).toContain(id);
  });

  it.each(TARGET_LANGS)('covers %s with several rules', (lang) => {
    expect(rules.filter((r) => r.languages.includes(lang)).length).toBeGreaterThanOrEqual(10);
  });
});
