import { describe, expect, it } from 'vitest';
import type { Gender, LangCode, Thread } from '../contracts/content';
import { contrastRatio, deltaE, simulate, VISION } from '../theme/colourBlind';
import { PAPER, PIGMENTS, type ThemeName } from '../theme/pigments';
import { cleanGenderColours, GENDER_INFO, GENDER_LANGS, genderInks, genderOf, mixOver } from './genderColours';

const THEMES: ThemeName[] = ['light', 'dark'];
const GENDERS = Object.keys(GENDER_INFO) as Gender[];
/** The card colour of each theme (tokens.css `--card`) and the text colour on it (`--fg`). */
const CARD: Record<ThemeName, string> = { light: '#fbf7ee', dark: '#26221c' };
const FG: Record<ThemeName, string> = { light: '#1f1a14', dark: '#eadfc8' };

const views = [(h: string) => h, ...VISION.map((v) => (h: string) => simulate(h, v))];
/** Smallest CIE76 distance between two colours as seen with normal vision and each dichromacy. */
const seen = (a: string, b: string) => Math.min(...views.map((f) => deltaE(f(a), f(b))));

const thread = (gender?: Thread['gender']): Thread => ({
  id: 'house',
  tier: 'core',
  gloss: 'house',
  forms: { en: 'house', de: 'Haus', nl: 'huis', af: 'huis' },
  ...(gender ? { gender } : {}),
});

describe('genderOf', () => {
  it.each([
    ['m', 'm', 'masculine'],
    ['f', 'f', 'feminine'],
    ['n', 'n', 'neuter'],
    ['c', 'c', 'common'],
    ['pl', 'pl', 'plural'],
  ] as const)('maps %s to the mark %s and the name %s', (g, mark, name) => {
    const out = genderOf(thread({ de: g }), 'de');
    expect(out).toMatchObject({ gender: g, mark, name });
    expect(out!.light).toMatch(/^#[0-9a-f]{6}$/);
    expect(out!.dark).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('is null when the thread has no gender at all (the sample, or before data loads)', () => {
    expect(genderOf(thread(), 'de')).toBeNull();
  });

  it('is null for a language the thread has no gender for', () => {
    expect(genderOf(thread({ de: 'f' }), 'nl')).toBeNull();
  });

  it('never tints English or Afrikaans, even if the data has a gender there', () => {
    expect(genderOf(thread({ en: 'n', af: 'c' } as Thread['gender']), 'en')).toBeNull();
    expect(genderOf(thread({ en: 'n', af: 'c' } as Thread['gender']), 'af')).toBeNull();
  });
});

describe('GENDER_LANGS', () => {
  it('gives German and Icelandic three genders and the plural', () => {
    for (const l of ['de', 'is'] as LangCode[]) expect(GENDER_LANGS[l]).toEqual(['m', 'f', 'n', 'pl']);
  });

  it('gives Dutch and the Scandinavian languages common, neuter and plural', () => {
    for (const l of ['nl', 'sv', 'nb', 'da'] as LangCode[]) expect(GENDER_LANGS[l]).toEqual(['c', 'n', 'pl']);
  });

  it('has no entry for English or Afrikaans', () => {
    expect(GENDER_LANGS.en).toBeUndefined();
    expect(GENDER_LANGS.af).toBeUndefined();
  });
});

describe('gender palette', () => {
  it('has five distinct genders', () => {
    expect(GENDERS).toEqual(['m', 'f', 'n', 'c', 'pl']);
  });

  it.each(THEMES)('keeps every gender ink at least 3:1 against the paper in the %s theme', (theme) => {
    for (const g of GENDERS) expect(contrastRatio(GENDER_INFO[g][theme], PAPER[theme])).toBeGreaterThanOrEqual(3);
  });

  it.each(THEMES)('keeps body text at least 4.5:1 on a tinted card in the %s theme', (theme) => {
    for (const g of GENDERS) {
      const wash = mixOver(GENDER_INFO[g][theme], CARD[theme]);
      expect(contrastRatio(FG[theme], wash)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(THEMES)('keeps genders at least 12 apart, also under colour blindness, in the %s theme', (theme) => {
    for (const a of GENDERS)
      for (const b of GENDERS)
        if (a < b) expect(seen(GENDER_INFO[a][theme], GENDER_INFO[b][theme]), `${a} vs ${b}`).toBeGreaterThanOrEqual(12);
  });

  it.each(THEMES)('keeps every gender at least 12 from every language ink, also under colour blindness, in the %s theme', (theme) => {
    for (const g of GENDERS)
      for (const [lang, p] of Object.entries(PIGMENTS))
        expect(seen(GENDER_INFO[g][theme], p[theme]), `${g} vs ${lang}`).toBeGreaterThanOrEqual(12);
  });
});

describe('mixOver', () => {
  it('is the base at 0 and the ink at 1', () => {
    expect(mixOver('#ff0000', '#000000', 0)).toBe('#000000');
    expect(mixOver('#ff0000', '#000000', 1)).toBe('#ff0000');
  });
});

describe('genderInks: the learner\'s own colours', () => {
  it('gives the tuned defaults when the learner has chosen nothing', () => {
    expect(genderInks('m', {})).toEqual({ light: GENDER_INFO.m.light, dark: GENDER_INFO.m.dark });
  });

  it('uses a chosen colour in both themes, and leaves the other genders alone', () => {
    const own = { f: '#123456' };
    expect(genderInks('f', own)).toEqual({ light: '#123456', dark: '#123456' });
    expect(genderInks('n', own)).toEqual({ light: GENDER_INFO.n.light, dark: GENDER_INFO.n.dark });
  });
});

describe('cleanGenderColours: stored colours are untrusted', () => {
  it('keeps well-formed #rrggbb colours for known genders, lower-cased', () => {
    expect(cleanGenderColours({ m: '#AABBCC', c: '#00ff00' })).toEqual({ m: '#aabbcc', c: '#00ff00' });
  });

  it('drops unknown genders and anything that is not a #rrggbb colour', () => {
    expect(cleanGenderColours({ m: 'red', f: '#abc', n: 7, x: '#000000', pl: '#0000001' })).toEqual({});
  });

  it('refuses something that is not an object at all', () => {
    for (const raw of [null, 'm', ['#000000'], 3]) expect(cleanGenderColours(raw)).toBeNull();
  });
});
