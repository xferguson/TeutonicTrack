import { describe, expect, it } from 'vitest';
import { applyCorrections, parseCorrections, type Correction } from './corrections';
import { mergeWords } from './wordlist';

const HEADER = 'sheet,row,lang,value,note';
const parse = (...lines: string[]) => parseCorrections([HEADER, ...lines].join('\n'));

const source = [
  ['English', 'sv', 'da', 'nl', 'de'],
  ['earth', 'jord', 'Jord', 'aarde', 'die Erda'],
  ['to prnounce', 'uttala', 'udtale', 'uitspreken', 'aussprechen'],
];
const added = [
  ['row', 'English', 'af', 'nb', 'is'],
  ['1', 'earth', 'aarde', 'jord', 'jörð'],
  ['2', 'to prnounce', 'uitspreek', 'uttale', 'bera fram'],
];
const fix = (c: Partial<Correction>): Correction => ({ sheet: 'nouns', row: 1, lang: 'de', value: 'die Erde', note: '', ...c });
const run = (c: Correction[]) => applyCorrections('nouns', source, added, c);

describe('parseCorrections', () => {
  it('reads rows in the documented format', () => {
    expect(parse('nouns,13,de,die Erde,"sheet slip: die Erda"')).toEqual([
      { sheet: 'nouns', row: 13, lang: 'de', value: 'die Erde', note: 'sheet slip: die Erda' },
    ]);
  });

  it('keeps multi-line values', () => {
    expect(parse('nouns,3,de,"die Ritze\ndie Schramme",x')[0].value).toBe('die Ritze\ndie Schramme');
  });

  it('accepts a file with only the header', () => {
    expect(parse()).toEqual([]);
  });

  it('rejects a wrong header', () => {
    expect(() => parseCorrections('a,b,c\n')).toThrow(/header/i);
  });

  it('rejects an unknown sheet', () => {
    expect(() => parse('prepositions,1,de,x,n')).toThrow(/unknown sheet "prepositions"/i);
  });

  it('rejects an unknown language', () => {
    expect(() => parse('nouns,1,fr,x,n')).toThrow(/unknown language "fr"/i);
  });

  it('rejects a row that is not a positive whole number', () => {
    expect(() => parse('nouns,0,de,x,n')).toThrow(/row/i);
    expect(() => parse('nouns,abc,de,x,n')).toThrow(/row/i);
  });

  it('rejects an empty value', () => {
    expect(() => parse('nouns,1,de, ,n')).toThrow(/empty value/i);
  });

  it('names the line of a bad correction', () => {
    expect(() => parse('nouns,1,de,ok,n', 'nouns,1,fr,x,n')).toThrow(/correction 2/i);
  });
});

describe('applyCorrections', () => {
  it('replaces a sheet cell and leaves the input untouched', () => {
    const out = run([fix({})]);
    expect(out.source[1][4]).toBe('die Erde');
    expect(source[1][4]).toBe('die Erda');
  });

  it('replaces a drafted cell', () => {
    expect(run([fix({ lang: 'is', value: 'jörð (f)' })]).added[1][4]).toBe('jörð (f)');
  });

  it('ignores corrections for other sheets', () => {
    expect(run([fix({ sheet: 'verbs', value: 'x' })]).source).toEqual(source);
  });

  it('keeps the drafted echo in step when the English is corrected', () => {
    const out = run([fix({ row: 2, lang: 'en', value: 'to pronounce' })]);
    expect(out.source[2][0]).toBe('to pronounce');
    expect(out.added[2][1]).toBe('to pronounce');
    expect(() => mergeWords('verb', out.source, out.added)).not.toThrow();
  });

  it('echoes only the English text, without the gloss, as the drafted file does', () => {
    const out = run([fix({ row: 2, lang: 'en', value: 'to pronounce (aloud)' })]);
    expect(out.source[2][0]).toBe('to pronounce (aloud)');
    expect(out.added[2][1]).toBe('to pronounce');
    expect(() => mergeWords('verb', out.source, out.added)).not.toThrow();
  });

  it('fails when the row is out of range', () => {
    expect(() => run([fix({ row: 3 })])).toThrow(/row 3 .*out of range/i);
  });

  it('fails when the value equals the current one', () => {
    expect(() => run([fix({ value: 'die Erda' })])).toThrow(/already/i);
  });

  it('fails when two corrections hit the same cell', () => {
    expect(() => run([fix({}), fix({ value: 'die Erde!' })])).toThrow(/twice/i);
  });
});
