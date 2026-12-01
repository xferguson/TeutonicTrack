import { describe, expect, it } from 'vitest';
import { buildThreads, withCognates } from './group.mjs';

describe('withCognates', () => {
  const thread = (id: string, forms: Record<string, { word: string; divergent: boolean }[]>) =>
    ({ id, word: id, pos: 'noun', gloss: null, rank: null, root: null, forms }) as Parameters<typeof withCognates>[0][number];
  const ok = { word: 'x', divergent: false };
  const bad = { word: 'y', divergent: true };

  it('keeps threads with at least the given number of languages showing a cognate form', () => {
    const threads = [thread('a', { de: [ok], sv: [ok] }), thread('b', { de: [ok], sv: [bad] }), thread('c', { de: [bad] })];
    expect(withCognates(threads, 2).map((t) => t.id)).toEqual(['a']);
    expect(withCognates(threads, 1).map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('handles zero threads', () => {
    expect(withCognates([], 2)).toEqual([]);
  });
});

type E = Parameters<typeof buildThreads>[0]['entries'][number];
const e = (over: Partial<E> & Pick<E, 'lang' | 'word'>): E => ({
  pos: 'noun',
  roots: [],
  ancestors: [],
  gloss: null,
  translations: [],
  ...over,
});
const tr = (lang: string, word: string) => ({ lang, word });
const freq = (...words: string[]) => new Map(words.map((w, i) => [w, { rank: i + 1, count: 100 - i }]));

const houseEntries = [
  e({ lang: 'en', word: 'house', roots: ['gem-pro:hūsą'], gloss: 'a building', translations: [tr('de', 'Haus'), tr('sv', 'hus'), tr('is', 'hús')] }),
  e({ lang: 'de', word: 'Haus', roots: ['gem-pro:hūsą'] }),
  e({ lang: 'sv', word: 'hus', roots: ['gem-pro:hūsą'] }),
  e({ lang: 'is', word: 'hús', roots: ['gem-pro:hūsą'] }),
];

describe('buildThreads', () => {
  it('groups an English word with its cognate translations', () => {
    const [t] = buildThreads({ entries: houseEntries, frequency: freq('house') });
    expect(t).toMatchObject({
      id: 'house-noun',
      word: 'house',
      pos: 'noun',
      gloss: 'a building',
      root: 'gem-pro:hūsą',
      rank: 1,
    });
    expect(t!.forms).toEqual({
      de: [{ word: 'Haus', divergent: false }],
      sv: [{ word: 'hus', divergent: false }],
      is: [{ word: 'hús', divergent: false }],
    });
  });

  it('keeps non-cognate equivalents and flags them divergent with the reason', () => {
    const entries = [
      e({ lang: 'en', word: 'sun', roots: ['gem-pro:sunnǭ'], translations: [tr('de', 'Sonne'), tr('sv', 'sol'), tr('da', 'sol')] }),
      e({ lang: 'de', word: 'Sonne', roots: ['gem-pro:sunnǭ'] }),
      e({ lang: 'sv', word: 'sol', roots: ['gem-pro:sōwelą'] }),
      e({ lang: 'da', word: 'sol' }),
    ];
    const [t] = buildThreads({ entries, frequency: freq() });
    expect(t!.forms.de).toEqual([{ word: 'Sonne', divergent: false }]);
    expect(t!.forms.sv).toEqual([{ word: 'sol', divergent: true, reason: 'different-root' }]);
    expect(t!.forms.da).toEqual([{ word: 'sol', divergent: true, reason: 'no-evidence' }]);
  });

  it('lists a cognate before a non-cognate synonym in the same language', () => {
    const entries = [
      e({ lang: 'en', word: 'house', roots: ['gem-pro:hūsą'], translations: [tr('de', 'Gebäude'), tr('de', 'Haus')] }),
      e({ lang: 'de', word: 'Gebäude', roots: ['gem-pro:bū'] }),
      e({ lang: 'de', word: 'Haus', roots: ['gem-pro:hūsą'] }),
    ];
    const [t] = buildThreads({ entries, frequency: freq() });
    expect(t!.forms.de!.map((f) => [f.word, f.divergent])).toEqual([['Haus', false], ['Gebäude', true]]);
  });

  it('resolves Afrikaans through its Dutch ancestor', () => {
    const entries = [
      e({ lang: 'en', word: 'house', roots: ['gmw-pro:hūs', 'gem-pro:hūsą'], translations: [tr('af', 'huis')] }),
      e({ lang: 'af', word: 'huis', ancestors: [{ lang: 'nl', word: 'huis' }] }),
      e({ lang: 'nl', word: 'huis', roots: ['gmw-pro:hūs'] }),
    ];
    expect(buildThreads({ entries, frequency: freq() })[0]!.forms.af).toEqual([{ word: 'huis', divergent: false }]);
  });

  it('flags every form divergent when the English word has no etymology (zero), with no root', () => {
    const entries = [e({ lang: 'en', word: 'tv', translations: [tr('de', 'Fernseher')] }), e({ lang: 'de', word: 'Fernseher', roots: ['gem-pro:x'] })];
    const [t] = buildThreads({ entries, frequency: freq() });
    expect(t!.root).toBeNull();
    expect(t!.forms.de).toEqual([{ word: 'Fernseher', divergent: true, reason: 'no-evidence' }]);
  });

  it('flags a translation with no entry of its own as divergent, no-evidence', () => {
    const entries = [e({ lang: 'en', word: 'house', roots: ['gem-pro:hūsą'], translations: [tr('de', 'Haus')] })];
    expect(buildThreads({ entries, frequency: freq() })[0]!.forms.de).toEqual([
      { word: 'Haus', divergent: true, reason: 'no-evidence' },
    ]);
  });

  it('matches by part of speech: a verb translation does not borrow the noun entry', () => {
    const entries = [
      e({ lang: 'en', word: 'drink', pos: 'verb', roots: ['gem-pro:drinkaną'], translations: [tr('de', 'trinken')] }),
      e({ lang: 'de', word: 'trinken', pos: 'verb', roots: ['gem-pro:drinkaną'] }),
      e({ lang: 'de', word: 'trinken', pos: 'noun', roots: ['gem-pro:other'] }),
    ];
    const [t] = buildThreads({ entries, frequency: freq() });
    expect(t!.id).toBe('drink-verb');
    expect(t!.forms.de).toEqual([{ word: 'trinken', divergent: false }]);
  });

  it('merges duplicate English entries (same word and part of speech) and de-duplicates translations', () => {
    const entries = [
      e({ lang: 'en', word: 'ship', roots: ['gem-pro:skipą'], translations: [tr('de', 'Schiff')] }),
      e({ lang: 'en', word: 'ship', roots: ['gem-pro:skipą'], gloss: 'a vessel', translations: [tr('de', 'Schiff'), tr('nl', 'schip')] }),
      e({ lang: 'de', word: 'Schiff', roots: ['gem-pro:skipą'] }),
      e({ lang: 'nl', word: 'schip', roots: ['gem-pro:skipą'] }),
    ];
    const threads = buildThreads({ entries, frequency: freq() });
    expect(threads).toHaveLength(1);
    expect(threads[0]!.gloss).toBe('a vessel');
    expect(threads[0]!.forms.de).toHaveLength(1);
    expect(Object.keys(threads[0]!.forms).sort()).toEqual(['de', 'nl']);
  });

  it('keeps same-spelling words of different parts of speech as separate threads with distinct ids', () => {
    const entries = [
      e({ lang: 'en', word: 'drink', pos: 'verb', translations: [tr('de', 'trinken')] }),
      e({ lang: 'en', word: 'drink', pos: 'noun', translations: [tr('de', 'Getränk')] }),
    ];
    const ids = buildThreads({ entries, frequency: freq() }).map((t) => t.id);
    expect(ids.sort()).toEqual(['drink-noun', 'drink-verb']);
  });

  it('skips English entries without any translation in a target language, and non-target languages', () => {
    const entries = [
      e({ lang: 'en', word: 'lonely' }),
      e({ lang: 'en', word: 'abc', translations: [tr('fr', 'abc')] }),
      e({ lang: 'de', word: 'Haus', translations: [tr('en', 'house')] }),
    ];
    expect(buildThreads({ entries, frequency: freq() })).toEqual([]);
  });

  it('returns nothing for no entries (zero)', () => {
    expect(buildThreads({ entries: [], frequency: new Map() })).toEqual([]);
  });

  it('ranks sets by English frequency, unranked last, ties alphabetical', () => {
    const mk = (w: string) => [
      e({ lang: 'en', word: w, roots: [`gem-pro:${w}`], translations: [tr('de', w)] }),
      e({ lang: 'de', word: w, roots: [`gem-pro:${w}`] }),
    ];
    const entries = [...mk('zebra'), ...mk('apple'), ...mk('mango'), ...mk('house')];
    const words = buildThreads({ entries, frequency: freq('house', 'zebra') }).map((t) => [t.word, t.rank]);
    expect(words).toEqual([['house', 1], ['zebra', 2], ['apple', null], ['mango', null]]);
  });

  it('looks frequency up case-insensitively', () => {
    const entries = [e({ lang: 'en', word: 'House', translations: [tr('de', 'Haus')] })];
    expect(buildThreads({ entries, frequency: freq('house') })[0]!.rank).toBe(1);
  });

  it('can be limited to some target languages', () => {
    const [t] = buildThreads({ entries: houseEntries, frequency: freq(), langs: ['de'] });
    expect(Object.keys(t!.forms)).toEqual(['de']);
  });
});
