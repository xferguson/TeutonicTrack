import { describe, expect, it } from 'vitest';
import { mergeWords, parseCsv, parseEnglish, parseForm } from './wordlist';

describe('parseCsv', () => {
  it('splits rows and cells', () => {
    expect(parseCsv('a,b\nc,d\n')).toEqual([['a', 'b'], ['c', 'd']]);
  });

  it('keeps newlines and commas inside quoted cells', () => {
    expect(parseCsv('a,"b\nc, d",e\n')).toEqual([['a', 'b\nc, d', 'e']]);
  });

  it('unescapes doubled quotes and strips a BOM', () => {
    expect(parseCsv('﻿"say ""hi""",x')).toEqual([['say "hi"', 'x']]);
  });

  it('copes with CRLF and a missing final newline', () => {
    expect(parseCsv('a,b\r\nc,d')).toEqual([['a', 'b'], ['c', 'd']]);
  });
});

describe('parseEnglish', () => {
  it('takes the first of comma-separated alternatives', () => {
    expect(parseEnglish('shadow, shade')).toEqual({ text: 'shadow' });
  });

  it('keeps a parenthetical as a gloss, not as an alternative split', () => {
    expect(parseEnglish('chemist (pharmacist), druggist')).toEqual({ text: 'chemist', gloss: 'pharmacist' });
    expect(parseEnglish('bank (of river)')).toEqual({ text: 'bank', gloss: 'of river' });
  });

  it('joins several bracketed remarks into one gloss', () => {
    expect(parseEnglish('to flee (run away from) (intrans.)')).toEqual({
      text: 'to flee',
      gloss: 'run away from; intrans.',
    });
    expect(parseEnglish('to ask (put a question)')).toEqual({ text: 'to ask', gloss: 'put a question' });
  });
});

describe('parseForm', () => {
  it('marks neuter nouns in common-gender languages and the rest common', () => {
    expect(parseForm('sv', 'moln (n)')).toEqual({ text: 'moln', gender: 'n' });
    expect(parseForm('sv', 'luft')).toEqual({ text: 'luft', gender: 'c' });
    expect(parseForm('nl', 'strand (n)')).toEqual({ text: 'strand', gender: 'n' });
  });

  it('trims stray spaces and capitalisation is kept as written', () => {
    expect(parseForm('da', 'Skygge  (n)')).toEqual({ text: 'Skygge', gender: 'n' });
  });

  it('reads the gender from the German article', () => {
    expect(parseForm('de', 'die Luft')).toEqual({ text: 'Luft', gender: 'f' });
    expect(parseForm('de', 'der Strand')).toEqual({ text: 'Strand', gender: 'm' });
    expect(parseForm('de', 'das Ufer')).toEqual({ text: 'Ufer', gender: 'n' });
  });

  it('records plurals and gives them no gender', () => {
    expect(parseForm('de', 'die Möbel (pl)')).toEqual({ text: 'Möbel', plural: true });
    expect(parseForm('sv', 'byxor (pl)')).toEqual({ text: 'byxor', plural: true });
  });

  it('gives Afrikaans no gender and Icelandic an explicit one', () => {
    expect(parseForm('af', 'lug')).toEqual({ text: 'lug' });
    expect(parseForm('is', 'loft (n)')).toEqual({ text: 'loft', gender: 'n' });
    expect(parseForm('is', 'sjór (m)')).toEqual({ text: 'sjór', gender: 'm' });
    expect(parseForm('is', 'á (f)')).toEqual({ text: 'á', gender: 'f' });
  });

  it('presents one alternative: the first line of a multi-line cell', () => {
    expect(parseForm('nl', 'lach\ngelach (n)')).toEqual({ text: 'lach', gender: 'c' });
    expect(parseForm('da', 'Fætter (male)\nKusine (female)')).toEqual({ text: 'Fætter', gender: 'c', note: 'male' });
  });

  it('keeps notes that are not a gender marker as a note', () => {
    expect(parseForm('sv', 'W.C. (pron. vay-say)')).toEqual({ text: 'W.C.', gender: 'c', note: 'pron. vay-say' });
  });

  it('rejects an empty cell with a clear error', () => {
    expect(() => parseForm('sv', '  ')).toThrow(/empty/i);
  });
});

describe('mergeWords (nouns)', () => {
  const header = ['English', 'Swedish', 'Danish', 'Dutch', 'German', ''];
  const source = [header, ['air', 'luft', 'Luft', 'lucht', 'die Luft', 'climate_scenery']];
  const added = [
    ['row', 'English', 'Afrikaans', 'Norwegian', 'Icelandic'],
    ['1', 'air', 'lug', 'luft', 'loft (n)'],
  ];

  it('combines the five sheet languages with the three added ones', () => {
    const [noun] = mergeWords('noun', source, added);
    expect(noun).toMatchObject({
      id: 'noun-air',
      pos: 'noun',
      category: 'climate_scenery',
      forms: {
        en: { text: 'air' },
        sv: { text: 'luft', gender: 'c' },
        nb: { text: 'luft', gender: 'c' },
        is: { text: 'loft', gender: 'n' },
        af: { text: 'lug' },
        de: { text: 'Luft', gender: 'f' },
      },
    });
    expect(Object.keys(noun.forms).sort()).toEqual(['af', 'da', 'de', 'en', 'is', 'nb', 'nl', 'sv']);
  });

  it('fails when an added row does not match the English of its source row', () => {
    const bad = [added[0], ['1', 'water', 'lug', 'luft', 'loft']];
    expect(() => mergeWords('noun', source, bad)).toThrow(/row 1.*air/i);
  });

  it('fails when a source row has no added translations', () => {
    expect(() => mergeWords('noun', source, [added[0]])).toThrow(/row 1.*missing/i);
  });

  it('gives duplicate English words distinct, stable ids', () => {
    const twice = [header, ...[1, 2].map(() => ['light', 'ljus (n)', 'Lys (n)', 'licht (n)', 'das Licht', 'general'])];
    const extra = [added[0], ['1', 'light', 'lys', 'lys', 'ljós (n)'], ['2', 'light', 'lys', 'lys', 'ljós (n)']];
    expect(mergeWords('noun', twice, extra).map((n) => n.id)).toEqual(['noun-light', 'noun-light-2']);
  });
});

describe('parts of speech other than nouns', () => {
  it('leaves verbs and adjectives without gender, articles or plurals', () => {
    expect(parseForm('de', 'raten (+ dat.)', 'verb')).toEqual({ text: 'raten', note: '+ dat.' });
    expect(parseForm('de', 'die Weste', 'adverb')).toEqual({ text: 'die Weste' });
    expect(parseForm('sv', 'moln (n)', 'adjective')).toEqual({ text: 'moln', note: 'n' });
    expect(parseForm('nl', '(zich) vermaken', 'verb')).toEqual({ text: '(zich) vermaken' });
  });

  it('presents the first line of a multi-line cell', () => {
    expect(parseForm('de', 'es ist ein Viertel vor fünf Uhr\n(or: drei Viertel auf fünf)', 'adverb')).toEqual({
      text: 'es ist ein Viertel vor fünf Uhr',
    });
  });

  it('merges a sheet without a category column', () => {
    const src = [
      ['English', 'Swedish', 'Danish', 'Dutch', 'German'],
      ['to see', 'se', 'se', 'zien', 'sehen'],
    ];
    const add = [['row', 'English', 'Afrikaans', 'Norwegian', 'Icelandic'], ['1', 'to see', 'sien', 'se', 'sjá']];
    const [verb] = mergeWords('verb', src, add);
    expect(verb).toMatchObject({ id: 'verb-to-see', pos: 'verb', category: 'verbs' });
    expect(verb.forms.is).toEqual({ text: 'sjá' });
  });

  it('uses the sheet category for adverbs', () => {
    const src = [['English', 'Swedish', 'Danish', 'Dutch', 'German', ''], ['here', 'här', 'her', 'hier', 'hier', 'place_and_motion']];
    const add = [['row', 'English', 'Afrikaans', 'Norwegian', 'Icelandic'], ['1', 'here', 'hier', 'her', 'hér']];
    expect(mergeWords('adverb', src, add)[0].category).toBe('place_and_motion');
  });
});
