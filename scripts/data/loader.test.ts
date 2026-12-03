import { copyFileSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES } from './languages';
import { loadWords } from './loader';

describe('loadWords (the committed sheets)', () => {
  const words = loadWords('data/source');
  const count = (pos: string) => words.filter((w) => w.pos === pos).length;

  it('reads every row of the four sheets', () => {
    expect(count('noun')).toBe(1260);
    expect(count('adverb')).toBe(156);
    expect(count('adjective')).toBe(257);
    expect(count('verb')).toBe(603);
  });

  it('gives every word a form in all eight languages', () => {
    for (const w of words) {
      for (const lang of LANGUAGE_CODES) {
        expect(w.forms[lang]?.text, `${w.id} ${lang}`).toBeTruthy();
      }
    }
  });

  it('has unique ids', () => {
    expect(new Set(words.map((w) => w.id)).size).toBe(words.length);
  });

  it('applies data/source/corrections.csv', () => {
    expect(words.find((w) => w.id === 'noun-earth')!.forms.de).toEqual({ text: 'Erde', gender: 'f' });
    expect(words.find((w) => w.id === 'noun-snake')!.forms.de).toEqual({ text: 'Schlange', gender: 'f' });
    expect(words.find((w) => w.id === 'verb-to-pronounce')!.forms.en.text).toBe('to pronounce');
    expect(words.find((w) => w.id === 'verb-to-prnounce')).toBeUndefined();
  });

  it('applies data/source/alignment.csv after the corrections', () => {
    const little = words.find((w) => w.id === 'adverb-a-little')!;
    expect(little.forms.sv.text).toBe('lite');
    expect(little.forms.de.text).toBe('ein bisschen');
  });

  it('lets alignment.csv change a cell that corrections.csv already fixed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'loom-'));
    for (const f of readdirSync('data/source')) if (f.endsWith('.csv')) copyFileSync(join('data/source', f), join(dir, f));
    writeFileSync(join(dir, 'corrections.csv'), 'sheet,row,lang,value,note\nnouns,1,de,die Erste,n\n');
    writeFileSync(join(dir, 'alignment.csv'), 'sheet,row,lang,value,note\nnouns,1,de,die Zweite,n\n');
    const first = loadWords(dir).find((w) => w.pos === 'noun')!;
    expect(first.forms.de.text).toBe('Zweite');
  });

  it('fails loudly when an alignment does not fit', () => {
    const dir = mkdtempSync(join(tmpdir(), 'loom-'));
    for (const f of readdirSync('data/source')) if (f.endsWith('.csv')) copyFileSync(join('data/source', f), join(dir, f));
    writeFileSync(join(dir, 'alignment.csv'), 'sheet,row,lang,value,note\nnouns,99999,de,x,n\n');
    expect(() => loadWords(dir)).toThrow(/alignment\.csv.*out of range/is);
  });

  it('fails loudly when a correction does not fit', () => {
    const dir = mkdtempSync(join(tmpdir(), 'loom-'));
    for (const f of readdirSync('data/source')) if (f.endsWith('.csv')) copyFileSync(join('data/source', f), join(dir, f));
    writeFileSync(join(dir, 'corrections.csv'), 'sheet,row,lang,value,note\nnouns,99999,de,x,n\n');
    expect(() => loadWords(dir)).toThrow(/out of range/i);
  });

  it('records the grammatical gender of nouns in languages that have it', () => {
    const hand = words.find((w) => w.id === 'noun-hand')!;
    expect(hand.forms.de).toEqual({ text: 'Hand', gender: 'f' });
    expect(hand.forms.is).toEqual({ text: 'hönd', gender: 'f' });
    expect(hand.forms.af).toEqual({ text: 'hand' });
  });
});
