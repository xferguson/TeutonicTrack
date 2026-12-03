import { describe, expect, it } from 'vitest';
import { SUBCLASSES, classifyEntry } from './subclasses.mjs';

const c = (pos: string, ...categories: string[]) => classifyEntry({ pos, categories });

describe('classifyEntry', () => {
  it('classifies by part of speech alone', () => {
    expect(c('pron')).toBe('pronoun');
    expect(c('art')).toBe('article');
    expect(c('prep')).toBe('preposition');
    expect(c('conj')).toBe('conjunction');
    expect(c('num')).toBe('numeral');
  });

  it('classifies by category, stripping the language prefix', () => {
    expect(c('verb', 'English modal verbs')).toBe('modal');
    expect(c('verb', 'English auxiliary verbs')).toBe('auxiliary');
    expect(c('adv', 'English negation')).toBe('negation');
    expect(c('det', 'English quantifiers')).toBe('quantifier');
    expect(c('adv', 'English temporal adverbs')).toBe('adverb-time');
    expect(c('adv', 'English locative adverbs')).toBe('adverb-place');
    expect(c('adv', 'English manner adverbs')).toBe('adverb-manner');
  });

  it('prefers the most specific subclass when an entry is in several categories', () => {
    expect(c('verb', 'English auxiliary verbs', 'English modal verbs')).toBe('modal');
    expect(c('adv', 'English adverbs', 'English negation')).toBe('negation');
  });

  it('lets a category beat the part of speech', () => {
    expect(c('det', 'English quantifiers')).toBe('quantifier');
    expect(c('det')).toBe('determiner');
  });

  it('returns null for open-class words, plain adverbs and unknown parts of speech', () => {
    expect(c('noun', 'English nouns')).toBeNull();
    expect(c('adv', 'English adverbs')).toBeNull();
    expect(c('verb')).toBeNull();
    expect(c('')).toBeNull();
  });

  it('lists each subclass once, in a fixed order', () => {
    expect(new Set(SUBCLASSES).size).toBe(SUBCLASSES.length);
    expect(SUBCLASSES[0]).toBe('pronoun');
  });
});
