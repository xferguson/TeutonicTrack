import { describe, expect, it } from 'vitest';
import { buildLexicon } from './lexicon.mjs';

type E = Parameters<typeof buildLexicon>[0][number];
const e = (lang: string, word: string, roots: string[] = [], ancestors: E['ancestors'] = [], pos = 'noun'): E => ({
  lang,
  word,
  pos,
  roots,
  ancestors,
  gloss: null,
  translations: [],
});
const k = (lang: string, word: string, pos = 'noun') => ({ lang, word, pos });

describe('buildLexicon', () => {
  it('resolves an entry to its own proto roots', () => {
    const lex = buildLexicon([e('sv', 'hus', ['gem-pro:hūsą'])]);
    expect(lex.resolveRoots(k('sv', 'hus'))).toEqual(['gem-pro:hūsą']);
  });

  it('gives no roots for an unknown word or an entry without etymology (zero)', () => {
    const lex = buildLexicon([e('sv', 'hus')]);
    expect(lex.resolveRoots(k('sv', 'hus'))).toEqual([]);
    expect(lex.resolveRoots(k('sv', 'nope'))).toEqual([]);
  });

  it('merges duplicate lemmas: same language, word and part of speech', () => {
    const lex = buildLexicon([e('de', 'Bank', ['gmw-pro:banka']), e('de', 'Bank', ['gem-pro:bankiz'])]);
    expect(lex.resolveRoots(k('de', 'Bank'))).toEqual(['gem-pro:bankiz', 'gmw-pro:banka']);
  });

  it('keeps parts of speech apart', () => {
    const lex = buildLexicon([e('en', 'drink', ['gem-pro:drinkaną'], [], 'verb'), e('en', 'drink', ['gem-pro:drankiz'], [], 'noun')]);
    expect(lex.resolveRoots(k('en', 'drink', 'verb'))).toEqual(['gem-pro:drinkaną']);
  });

  it('follows ancestors that are themselves in the lexicon (Afrikaans via Dutch), through a chain', () => {
    const lex = buildLexicon([
      e('af', 'huis', [], [{ lang: 'nl', word: 'huis' }]),
      e('nl', 'huis', [], [{ lang: 'dum', word: 'huus' }]),
      e('dum', 'huus', ['gmw-pro:hūs']),
    ]);
    expect(lex.resolveRoots(k('af', 'huis'))).toEqual(['gmw-pro:hūs']);
  });

  it('survives ancestor cycles', () => {
    const lex = buildLexicon([
      e('a', 'x', ['gem-pro:r'], [{ lang: 'b', word: 'y' }]),
      e('b', 'y', [], [{ lang: 'a', word: 'x' }]),
    ]);
    expect(lex.resolveRoots(k('b', 'y'))).toEqual(['gem-pro:r']);
  });

  it('ignores ancestors that are not in the lexicon', () => {
    const lex = buildLexicon([e('de', 'Haus', ['gmw-pro:hūs'], [{ lang: 'goh', word: 'hūs' }])]);
    expect(lex.resolveRoots(k('de', 'Haus'))).toEqual(['gmw-pro:hūs']);
  });

  it('treats forms sharing a root as cognate', () => {
    const lex = buildLexicon([e('sv', 'hus', ['gem-pro:hūsą']), e('da', 'hus', ['gem-pro:hūsą'])]);
    expect(lex.sharesRoot(k('sv', 'hus'), k('da', 'hus'))).toBe(true);
  });

  it('bridges Proto-West-Germanic and Proto-Germanic through an entry that cites both', () => {
    const lex = buildLexicon([
      e('en', 'house', ['gmw-pro:hūs', 'gem-pro:hūsą']),
      e('de', 'Haus', ['gmw-pro:hūs']),
      e('sv', 'hus', ['gem-pro:hūsą']),
    ]);
    expect(lex.sharesRoot(k('de', 'Haus'), k('sv', 'hus'))).toBe(true);
    expect(lex.sharesRoot(k('en', 'house'), k('sv', 'hus'))).toBe(true);
  });

  it('a merged duplicate lemma is cognate with the relatives of each of its etymologies (many)', () => {
    const lex = buildLexicon([
      e('de', 'Bank', ['gmw-pro:banka']),
      e('de', 'Bank', ['gem-pro:bankiz']),
      e('en', 'bank', ['gmw-pro:banka']),
      e('sv', 'bank', ['gem-pro:bankiz']),
    ]);
    expect(lex.sharesRoot(k('de', 'Bank'), k('en', 'bank'))).toBe(true);
    expect(lex.sharesRoot(k('de', 'Bank'), k('sv', 'bank'))).toBe(true);
    expect(lex.sharesRoot(k('en', 'bank'), k('sv', 'bank'))).toBe(false);
  });

  it('keeps different roots apart', () => {
    const lex = buildLexicon([e('en', 'sun', ['gem-pro:sunnǭ']), e('sv', 'sol', ['gem-pro:sōwelą'])]);
    expect(lex.sharesRoot(k('en', 'sun'), k('sv', 'sol'))).toBe(false);
  });

  it('is never cognate when either side has no roots', () => {
    const lex = buildLexicon([e('en', 'sun', ['gem-pro:sunnǭ']), e('sv', 'sol')]);
    expect(lex.sharesRoot(k('en', 'sun'), k('sv', 'sol'))).toBe(false);
    expect(lex.sharesRoot(k('sv', 'sol'), k('sv', 'sol'))).toBe(false);
  });

  it('gives a stable group id for cognates and null without roots', () => {
    const lex = buildLexicon([e('sv', 'hus', ['gem-pro:hūsą']), e('da', 'hus', ['gem-pro:hūsą']), e('sv', 'x')]);
    expect(lex.rootGroup(k('sv', 'hus'))).toBe(lex.rootGroup(k('da', 'hus')));
    expect(lex.rootGroup(k('sv', 'hus'))).toBe('gem-pro:hūsą');
    expect(lex.rootGroup(k('sv', 'x'))).toBeNull();
  });

  it('handles an empty lexicon (zero) and a single entry (one)', () => {
    expect(buildLexicon([]).resolveRoots(k('de', 'Haus'))).toEqual([]);
    expect(buildLexicon([e('de', 'Haus', ['gmw-pro:hūs'])]).rootGroup(k('de', 'Haus'))).toBe('gmw-pro:hūs');
  });
});
