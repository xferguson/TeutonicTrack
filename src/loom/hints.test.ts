import { describe, expect, it } from 'vitest';
import { GENERIC_HINT, HINT_AFTER_MISSES, hintFor, showHint } from './hints';

describe('hintFor', () => {
  it.each([
    ['grå', ['Swedish', 'Norwegian', 'Danish']],
    ['Fluß', ['German']],
    ['ijs', ['Dutch']],
    ['þú', ['Icelandic']],
    ['hvað', ['Icelandic']],
    ['Mädchen', ['German', 'Swedish']],
  ])('%s names its candidate languages', (form, names) => {
    const hint = hintFor(form);
    for (const n of names) expect(hint).toContain(n);
  });

  it('only names languages that match the letters', () => {
    expect(hintFor('ijs')).not.toContain('German');
    expect(hintFor('grå')).not.toContain('Icelandic');
  });

  it('combines cues from several letters', () => {
    const hint = hintFor('ßå');
    expect(hint).toContain('German');
    expect(hint).toContain('Swedish');
  });

  it('is case-insensitive', () => {
    expect(hintFor('IJS')).toBe(hintFor('ijs'));
  });

  it('falls back to a generic hint without special letters', () => {
    expect(hintFor('hus')).toBe(GENERIC_HINT);
    expect(hintFor('')).toBe(GENERIC_HINT);
  });

  it('never states the answer outright', () => {
    for (const form of ['grå', 'ijs', 'þú', 'Fluß']) {
      const hint = hintFor(form);
      expect(hint).not.toMatch(/\b(is|answer)\b/i);
      expect(hint).toMatch(/might|could|points/i);
    }
  });
});

describe('showHint', () => {
  it('appears from the second miss', () => {
    expect(HINT_AFTER_MISSES).toBe(2);
    expect(showHint(undefined)).toBe(false);
    expect(showHint(0)).toBe(false);
    expect(showHint(1)).toBe(false);
    expect(showHint(2)).toBe(true);
    expect(showHint(5)).toBe(true);
  });
});
