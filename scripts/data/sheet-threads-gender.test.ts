import { describe, expect, it } from 'vitest';
import { validateThreads } from '../../src/content/validate';
import { wordsToThreads } from './sheet-threads';
import type { Pos, Word } from './wordlist';

const word = (forms: Record<string, object>, pos: Pos = 'noun'): Word =>
  ({ id: `${pos}-house`, pos, category: 'general', forms: { en: { text: 'house' }, ...forms } }) as unknown as Word;

const emit = (w: Word) => wordsToThreads([w], []).get(w.id)!;

describe('wordsToThreads: gender', () => {
  it('carries each language gender from the sheet', () => {
    const t = emit(word({ de: { text: 'Haus', gender: 'n' }, nl: { text: 'huis', gender: 'n' }, sv: { text: 'hus', gender: 'n' }, is: { text: 'hús', gender: 'n' } }));
    expect(t.gender).toEqual({ de: 'n', nl: 'n', sv: 'n', is: 'n' });
  });

  it('keeps the common gender of Dutch and Scandinavian words', () => {
    expect(emit(word({ nl: { text: 'de man', gender: 'c' }, da: { text: 'en mand', gender: 'c' } })).gender).toEqual({ nl: 'c', da: 'c' });
  });

  it('turns a plural-only word into pl, whatever else the sheet says', () => {
    expect(emit(word({ de: { text: 'Eltern', plural: true }, nl: { text: 'ouders', plural: true, gender: 'c' } })).gender).toEqual({ de: 'pl', nl: 'pl' });
  });

  it('leaves out English and Afrikaans, which have no gender to show', () => {
    const t = emit(word({ de: { text: 'Haus', gender: 'n' }, af: { text: 'huis', plural: true }, en: { text: 'house', gender: 'n' } }));
    expect(t.gender).toEqual({ de: 'n' });
  });

  it('omits the field for words with no gender, such as verbs', () => {
    expect(emit(word({ de: { text: 'gehen' } }, 'verb'))).not.toHaveProperty('gender');
  });

  it('produces threads the validator accepts', () => {
    const w = word({ de: { text: 'Haus', gender: 'n' }, nl: { text: 'huis', gender: 'n' } });
    expect(() => validateThreads([emit(w)])).not.toThrow();
  });
});
