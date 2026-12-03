import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { foldWithMap, locateRule, matchRule, normalise, vowelGroupsBefore } from './match-rule.mjs';
import type { Rule } from './schema.mjs';

const rule = (over: Partial<Rule> = {}): Rule =>
  ({
    id: 't-z',
    title: 't',
    why: 'w',
    languages: ['de'],
    examples: [],
    en: { pattern: 't', position: 'any' },
    target: { pattern: 'z', position: 'any' },
    normalise: ['case'],
    ...over,
  }) as Rule;

describe('match-rule is pure', () => {
  it('imports nothing from node or the file system', () => {
    const source = readFileSync(new URL('./match-rule.mjs', import.meta.url), 'utf8');
    expect(source).not.toMatch(/^\s*import\s/m);
  });
});

describe('normalise and foldWithMap', () => {
  it('folds case and diacritics', () => {
    expect(normalise('Süb', ['case', 'diacritics'])).toBe('sub');
    expect(normalise('Süb', [])).toBe('Süb');
  });
  it('maps each folded character back to the written form', () => {
    const f = foldWithMap('Sob', ['case']);
    expect(f.text).toBe('sob');
    expect(f.starts).toEqual([0, 1, 2]);
    expect(f.ends).toEqual([1, 2, 3]);
  });
});

describe('vowelGroupsBefore', () => {
  it('counts vowel groups, treating y before a vowel as a consonant', () => {
    expect(vowelGroupsBefore('water', 3)).toBe(1);
    expect(vowelGroupsBefore('yes', 1)).toBe(0);
  });
});

describe('matchRule', () => {
  it('returns spans in the folded forms, or null', () => {
    expect(matchRule(rule(), 'ten', 'zehn')).toEqual({ en: { start: 0, end: 1 }, target: { start: 0, end: 1 } });
    expect(matchRule(rule(), 'ten', 'Haus')).toBeNull();
  });
});

describe('locateRule', () => {
  it('returns spans in the written forms', () => {
    expect(locateRule(rule({ normalise: ['case', 'diacritics'] }), 'Tüt', 'zab')).toEqual({ en: { start: 0, end: 1 }, target: { start: 0, end: 1 } });
    expect(locateRule(rule({ normalise: ['case'] }), 'Sob', 'Sozb')).toBeNull();
  });
  it('agrees with matchRule on whether a rule fires', () => {
    expect(locateRule(rule(), 'ten', 'Haus')).toBeNull();
    expect(locateRule(rule(), 'ten', 'zehn')).not.toBeNull();
  });
});
