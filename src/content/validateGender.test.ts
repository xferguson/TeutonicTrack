import { describe, expect, it } from 'vitest';
import { validateThreads } from './validate';

const house = () => ({
  id: 'house',
  tier: 'core',
  gloss: 'house',
  forms: { en: 'house', de: 'Haus', nl: 'huis' },
});

describe('validateThreads: gender', () => {
  it('accepts a gender for each language that has one', () => {
    const t = { ...house(), gender: { de: 'n', nl: 'c' } };
    expect(validateThreads([t])).toEqual([t]);
  });

  it('accepts the plural in any language that has genders', () => {
    const t = { ...house(), gender: { de: 'pl', nl: 'pl' } };
    expect(validateThreads([t])).toEqual([t]);
  });

  it('still accepts threads with no gender, and does not add one', () => {
    expect(validateThreads([house()])[0]).not.toHaveProperty('gender');
  });

  it.each([
    ['de', 'c'],
    ['nl', 'm'],
    ['sv', 'f'],
    ['is', 'c'],
  ])('rejects %s gender "%s", which that language does not use', (lang, value) => {
    expect(() => validateThreads([{ ...house(), gender: { [lang]: value } }])).toThrow(
      new RegExp(`thread #0 \\("house"\\): gender\\.${lang}: "${value}" is not one of`),
    );
  });

  it.each(['en', 'af'])('rejects a gender for %s, which has none', (lang) => {
    expect(() => validateThreads([{ ...house(), gender: { [lang]: 'n' } }])).toThrow(
      new RegExp(`gender\\.${lang}: .*has no grammatical gender`),
    );
  });

  it('rejects an unknown language and a non-object', () => {
    expect(() => validateThreads([{ ...house(), gender: { xx: 'n' } }])).toThrow(/gender\.xx: unknown language "xx"/);
    expect(() => validateThreads([{ ...house(), gender: 'n' }])).toThrow(/gender must be an object keyed by language code/);
  });

  it('rejects a value that is not a string', () => {
    expect(() => validateThreads([{ ...house(), gender: { de: 3 } }])).toThrow(/gender\.de: 3 is not one of/);
  });
});
