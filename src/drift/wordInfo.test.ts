import { describe, expect, it } from 'vitest';
import { describeWord } from './wordInfo';

describe('describeWord: what tapping a Drift word says', () => {
  it('names the language and gender of a noun, and what its colour means', () => {
    expect(describeWord('de', 'm', true)).toBe('German noun, masculine (m): masculine nouns are tinted this colour and marked m.');
    expect(describeWord('sv', 'c', true)).toBe('Swedish noun, common (c): common nouns are tinted this colour and marked c.');
  });

  it('says the tint is off when the learner turned it off, and still gives the mark', () => {
    expect(describeWord('nl', 'n', false)).toBe('Dutch noun, neuter (n): marked n. Tinting by gender is off in Settings.');
  });

  it('says English and Afrikaans have no grammatical gender', () => {
    expect(describeWord('en', undefined, true)).toBe('English. English nouns have no grammatical gender.');
    expect(describeWord('af', undefined, true)).toBe('Afrikaans. Afrikaans nouns have no grammatical gender.');
  });

  it('says a word without a gender in a gendered language is not a noun', () => {
    expect(describeWord('de', undefined, true)).toBe('German. Only nouns have a gender, and this word is not one.');
  });
});
