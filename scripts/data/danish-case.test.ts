import { describe, expect, it } from 'vitest';
import { isProperName, modernDanishCase } from './danish-case';
import { loadWords } from './loader';

describe('modernDanishCase', () => {
  it('lowercases a common noun', () => {
    expect(modernDanishCase('Hus', { properName: false })).toBe('hus');
    expect(modernDanishCase('Æg', { properName: false })).toBe('æg');
  });

  it('lowercases nouns inside a phrase', () => {
    expect(modernDanishCase('om Aftenen', { properName: false })).toBe('om aftenen');
    expect(modernDanishCase('Klokken er fem', { properName: false })).toBe('klokken er fem');
  });

  it('keeps a proper name as written', () => {
    expect(modernDanishCase('Danmark', { properName: true })).toBe('Danmark');
    expect(modernDanishCase('De Forenede Stater', { properName: true })).toBe('De Forenede Stater');
  });

  it('treats only countries and continents as proper names', () => {
    expect(isProperName('countries_and_peoples', 'Denmark')).toBe(true);
    expect(isProperName('countries_and_peoples', 'a Dane')).toBe(false);
    expect(isProperName('countries_and_peoples', 'an American')).toBe(false);
    expect(isProperName('general', 'house')).toBe(false);
  });

  it('leaves text that is already lowercase alone', () => {
    expect(modernDanishCase('lidt', { properName: false })).toBe('lidt');
  });
});

describe('Danish in the committed words', () => {
  const words = loadWords('data/source');
  const da = (id: string) => words.find((w) => w.id === id)!.forms.da.text;

  it('writes common nouns in lowercase, as Danish has since 1948', () => {
    expect(da('noun-house')).toBe('hus');
    expect(da('noun-an-american')).toBe('en amerikaner');
    expect(da('adverb-in-the-evening')).toBe('om aftenen');
  });

  it('keeps countries and continents capitalised', () => {
    expect(da('noun-denmark')).toBe('Danmark');
    expect(da('noun-europe')).toBe('Europa');
    expect(da('noun-united-states')).toBe('De Forenede Stater');
  });

  it('has no capital letter outside proper names', () => {
    const proper = (w: (typeof words)[number]) => isProperName(w.category, w.forms.en.text);
    const offenders = words.filter((w) => !proper(w) && /\p{Lu}/u.test(w.forms.da.text)).map((w) => `${w.id}: ${w.forms.da.text}`);
    expect(offenders).toEqual([]);
  });
});
