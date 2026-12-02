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

  it('records the grammatical gender of nouns in languages that have it', () => {
    const hand = words.find((w) => w.id === 'noun-hand')!;
    expect(hand.forms.de).toEqual({ text: 'Hand', gender: 'f' });
    expect(hand.forms.is).toEqual({ text: 'hönd', gender: 'f' });
    expect(hand.forms.af).toEqual({ text: 'hand' });
  });
});
