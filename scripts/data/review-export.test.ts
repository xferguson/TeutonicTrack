import { describe, expect, it } from 'vitest';
import { parseCsv, type Word } from './wordlist';
import { convertReviews, exportReview, renderDraft, reviewRows, toCsv } from './review-export';

const word = (id: string, pos: Word['pos'], category: string, en: string, forms: Record<string, object> = {}): Word =>
  ({
    id,
    pos,
    category,
    forms: { en: { text: en }, de: { text: 'x' }, nl: { text: 'x' }, sv: { text: 'x' }, da: { text: 'x' }, af: { text: `${en}-af` }, nb: { text: `${en}-nb` }, is: { text: `${en}-is` }, ...forms },
  }) as Word;

const words: Word[] = [
  word('noun-a', 'noun', 'general', 'a'),
  word('noun-b', 'noun', 'general', 'b'),
  word('noun-c', 'noun', 'ship', 'c'),
  word('noun-d', 'noun', 'motor_and_bicycle', 'd'),
  word('verb-e', 'verb', 'verbs', 'e'),
  word('noun-f', 'noun', 'general', 'f'),
];
// rows: nouns a=1 b=2 c=3 d=4 f=5; verbs e=1
const freq = {
  'noun-a': { is: 5 },
  'noun-b': { is: 2 },
  'noun-c': { is: 6 },
  'noun-d': { is: 7 },
  'verb-e': { is: 1 },
  // noun-f: no reading
};

describe('reviewRows', () => {
  const rows = reviewRows(words, freq, 'is');

  it('ranks technical themes, then missing frequency, then rising frequency', () => {
    expect(rows.map((r) => r.english)).toEqual(['d', 'c', 'f', 'e', 'b', 'a']);
  });

  it('carries the 1-based data row of its own sheet', () => {
    expect(rows.find((r) => r.english === 'd')).toMatchObject({ sheet: 'nouns', row: 4 });
    expect(rows.find((r) => r.english === 'e')).toMatchObject({ sheet: 'verbs', row: 1 });
  });

  it('leaves correction and note empty and shows the draft', () => {
    expect(rows[0]).toMatchObject({ draft: 'd-is', correction: '', note: '' });
  });

  it('is deterministic', () => {
    expect(reviewRows([...words].reverse(), freq, 'is').map((r) => r.english)).toEqual(rows.map((r) => r.english));
  });
});

describe('renderDraft', () => {
  it('shows gender markers as the sheets write them', () => {
    expect(renderDraft('de', { text: 'Erde', gender: 'f' })).toBe('die Erde');
    expect(renderDraft('is', { text: 'loft', gender: 'n' })).toBe('loft (n)');
    expect(renderDraft('nb', { text: 'luft', gender: 'c' })).toBe('luft');
    expect(renderDraft('nb', { text: 'hus', gender: 'n' })).toBe('hus (n)');
    expect(renderDraft('af', { text: 'lug' })).toBe('lug');
    expect(renderDraft('is', { text: 'buxur', plural: true })).toBe('buxur (pl)');
  });
});

describe('exportReview', () => {
  it('writes a header and quotes awkward cells', () => {
    const csv = exportReview([word('noun-a', 'noun', 'general', 'a, b', { en: { text: 'a, b' } })], {}, 'af');
    const parsed = parseCsv(csv);
    expect(parsed[0]).toEqual(['sheet', 'row', 'english', 'draft', 'correction', 'note']);
    expect(parsed[1][2]).toBe('a, b');
  });
});

describe('toCsv', () => {
  it('quotes cells with commas, quotes and newlines', () => {
    expect(toCsv([['a,b', 'c"d', 'e']])).toBe('"a,b","c""d",e\n');
  });
});

describe('convertReviews', () => {
  const filled = 'sheet,row,english,draft,correction,note\nnouns,13,Earth,die Erda,die Erde,"sheet slip"\nnouns,14,Sun,die Sonne,,\nverbs,2,go,gå,   ,why\n';

  it('turns filled rows into the corrections overlay and skips blank ones', () => {
    expect(convertReviews([{ lang: 'de', csv: filled }])).toBe('sheet,row,lang,value,note\nnouns,13,de,die Erde,sheet slip\n');
  });

  it('orders by sheet, row, then language across files', () => {
    const a = 'sheet,row,english,draft,correction,note\nnouns,2,x,y,two,\n';
    const b = 'sheet,row,english,draft,correction,note\nnouns,2,x,y,zwei,\nadverbs,9,x,y,nine,\n';
    const out = convertReviews([{ lang: 'nb', csv: b }, { lang: 'af', csv: a }]);
    expect(out).toBe('sheet,row,lang,value,note\nadverbs,9,nb,nine,\nnouns,2,af,two,\nnouns,2,nb,zwei,\n');
  });

  it('fails clearly on an unknown sheet or bad row', () => {
    const bad = 'sheet,row,english,draft,correction,note\nfoo,1,x,y,z,\n';
    expect(() => convertReviews([{ lang: 'af', csv: bad }])).toThrow(/sheet/);
    const bad2 = 'sheet,row,english,draft,correction,note\nnouns,0,x,y,z,\n';
    expect(() => convertReviews([{ lang: 'af', csv: bad2 }])).toThrow(/row/);
  });
});
