import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../lang/languages';
import { contrastRatio, deltaE, simulate, VISION, type Vision } from './colourBlind';
import { PAPER, PIGMENTS, type ThemeName } from './pigments';

/** CIE76 distance below which two inks are hard to tell apart in small print. */
const MIN_DELTA_E = 12;
/** WCAG 1.4.11 non-text contrast, for ink against its paper. */
const MIN_CONTRAST = 3;

const THEMES: ThemeName[] = ['light', 'dark'];

describe('simulate', () => {
  it('leaves greys alone for every kind of colour blindness', () => {
    for (const v of VISION) {
      expect(deltaE('#808080', simulate('#808080', v))).toBeLessThan(2);
    }
  });

  it('collapses red and green under protanopia and deuteranopia', () => {
    const plain = deltaE('#c0392b', '#2e8a4e');
    expect(plain).toBeGreaterThan(60);
    for (const v of ['protanopia', 'deuteranopia'] as const) {
      expect(deltaE(simulate('#c0392b', v), simulate('#2e8a4e', v))).toBeLessThan(plain / 2);
    }
  });

  it('collapses blue and green under tritanopia', () => {
    const plain = deltaE('#1f4aa8', '#2e8a6e');
    expect(deltaE(simulate('#1f4aa8', 'tritanopia'), simulate('#2e8a6e', 'tritanopia'))).toBeLessThan(plain);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for identical colours', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#336699', '#336699')).toBeCloseTo(1, 5);
  });
});

describe.each(THEMES)('pigments (%s theme)', (theme) => {
  const pairs = LANGUAGES.flatMap((a, i) => LANGUAGES.slice(i + 1).map((b) => [a.code, b.code] as const));

  it('has exactly one pigment per language', () => {
    expect(Object.keys(PIGMENTS).sort()).toEqual(LANGUAGES.map((l) => l.code).sort());
    for (const l of LANGUAGES) expect(PIGMENTS[l.code].name).toBeTruthy();
    expect(new Set(LANGUAGES.map((l) => PIGMENTS[l.code][theme])).size).toBe(LANGUAGES.length);
  });

  it.each(['normal', ...VISION] as (Vision | 'normal')[])('keeps every pair distinguishable: %s', (vision) => {
    for (const [a, b] of pairs) {
      const ca = vision === 'normal' ? PIGMENTS[a][theme] : simulate(PIGMENTS[a][theme], vision);
      const cb = vision === 'normal' ? PIGMENTS[b][theme] : simulate(PIGMENTS[b][theme], vision);
      expect(deltaE(ca, cb), `${a} vs ${b}`).toBeGreaterThanOrEqual(MIN_DELTA_E);
    }
  });

  it('keeps each ink readable on its paper', () => {
    for (const l of LANGUAGES) {
      expect(contrastRatio(PIGMENTS[l.code][theme], PAPER[theme]), l.code).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });
});
