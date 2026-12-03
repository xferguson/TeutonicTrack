import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { foldWithMap, locateRule, looksCognate, matchRule, normalise, skeleton, vowelGroupsBefore } from './match-rule.mjs';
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

describe('skeleton', () => {
  it('keeps one class letter per run of consonants of the same kind', () => {
    // P lips, T tongue tip, K back of the mouth, L, R, N nasals; vowels are dropped
    expect(skeleton('water')).toBe('PTR');
    expect(skeleton('Wasser')).toBe('PTR');
    expect(skeleton('Schnee')).toBe('TKN');
    expect(skeleton('pepper')).toBe('PR');
  });
  it('reads th, ph and gh as one sound', () => {
    expect(skeleton('tooth')).toBe('T');
    expect(skeleton('night')).toBe('NKT');
  });
  it('reads soft c as s and English wh as the older hw', () => {
    expect(skeleton('ice')).toBe('T');
    expect(skeleton('cat')).toBe('KT');
    expect(skeleton('what')).toBe('KPT');
  });
  it('reads y as a consonant only before a vowel', () => {
    expect(skeleton('yes')).toBe('KT');
    expect(skeleton('thirsty')).toBe('TRT');
  });
});

describe('looksCognate', () => {
  it.each([
    ['tooth', 'Zahn'],
    ['tooth', 'tand'],
    ['ice', 'Eis'],
    ['what', 'hva'],
    ['sit', 'sitzen'],
    ['day', 'Tag'],
    ['borrow', 'borgen'],
    ['hedge', 'Hecke'],
    ['night', 'natt'],
    ['ship', 'skip'],
    ['find', 'finna'],
  ])('accepts %s ↔ %s', (en, target) => {
    expect(looksCognate(en, target)).toBe(true);
  });

  // pairs the vowel-group alignment alone used to tag, though the words are not related
  it.each([
    ['write', 'skriva'],
    ['chalk', 'Kreide'],
    ['smoke', 'Rauch'],
    ['spine', 'Rückgrat'],
    ['wealth', 'rijkdom'],
    ['outside', 'draussen'],
  ])('rejects %s ↔ %s', (en, target) => {
    expect(looksCognate(en, target)).toBe(false);
  });

  // short words can share a skeleton by chance; the first consonant, the steadiest sound, tells them apart
  it.each([
    ['put', 'setja'],
    ['make', 'gøre'],
    ['fog', 'tåge'],
    ['goat', 'Ziege'],
    ['piece', 'stycke'],
    ['doctor', 'läkare'],
  ])('rejects %s ↔ %s, which start with different kinds of consonant', (en, target) => {
    expect(looksCognate(en, target)).toBe(false);
  });

  it.each([
    ['year', 'år'],
    ['word', 'ord'],
    ['ring', 'hringur'],
    ['knee', 'hné'],
    ['yellow', 'gelb'],
  ])('accepts %s ↔ %s, where one side lost or gained a glide or h', (en, target) => {
    expect(looksCognate(en, target)).toBe(true);
  });

  it.each([
    ['melt', 'schmelzen'],
    ['melt', 'smälta'],
    ['sneeze', 'niesen'],
    ['scratch', 'kratzen'],
  ])('accepts %s ↔ %s, where one side has an extra s in front', (en, target) => {
    expect(looksCognate(en, target)).toBe(true);
  });

  it('does not judge a word with no consonants', () => {
    expect(looksCognate('eye', 'Auge')).toBe(true);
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
