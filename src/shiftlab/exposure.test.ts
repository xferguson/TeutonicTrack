import { describe, expect, it, vi } from 'vitest';
import type { Thread } from '../contracts/content';
import { addExposures, isUnlocked, parseExposure, rulesShown, UNLOCK_THRESHOLD } from './exposure';

const thread = (rules?: Thread['rules']): Thread => ({
  id: 'water',
  tier: 'core',
  gloss: 'water',
  forms: { en: 'water', de: 'Wasser' },
  rules,
});

describe('rulesShown', () => {
  it('is empty for no tags, no rules for that language, or an empty list', () => {
    expect(rulesShown(thread(), 'de')).toEqual([]);
    expect(rulesShown(thread({ nl: ['t-z'] }), 'de')).toEqual([]);
    expect(rulesShown(thread({ de: [] }), 'de')).toEqual([]);
  });
  it('lists one rule, or many in order', () => {
    expect(rulesShown(thread({ de: ['t-ss'] }), 'de')).toEqual(['t-ss']);
    expect(rulesShown(thread({ de: ['t-z', 't-ss', 'p-pf'] }), 'de')).toEqual(['t-z', 't-ss', 'p-pf']);
  });
  it('lists only the placed language, and a rule listed twice once', () => {
    expect(rulesShown(thread({ de: ['t-z', 't-z'], nl: ['x'] }), 'de')).toEqual(['t-z']);
  });
});

describe('addExposures', () => {
  it('adds one per id without changing the input', () => {
    const before = { 't-z': 1 };
    const after = addExposures(before, ['t-z', 't-ss']);
    expect(after).toEqual({ 't-z': 2, 't-ss': 1 });
    expect(before).toEqual({ 't-z': 1 });
  });
  it('does nothing for no ids', () => {
    expect(addExposures({ a: 1 }, [])).toEqual({ a: 1 });
  });
});

describe('isUnlocked', () => {
  it('opens exactly at the threshold', () => {
    expect(UNLOCK_THRESHOLD).toBe(3);
    expect(isUnlocked({ r: UNLOCK_THRESHOLD - 1 }, 'r')).toBe(false);
    expect(isUnlocked({ r: UNLOCK_THRESHOLD }, 'r')).toBe(true);
    expect(isUnlocked({ r: UNLOCK_THRESHOLD + 1 }, 'r')).toBe(true);
  });
  it('is locked for a rule never met', () => {
    expect(isUnlocked({}, 'r')).toBe(false);
  });
});

describe('parseExposure', () => {
  it('accepts a counts object and a missing one is not valid', () => {
    expect(parseExposure({ counts: { 't-z': 2 } })).toEqual({ 't-z': 2 });
    expect(parseExposure({ counts: {} })).toEqual({});
    expect(parseExposure(undefined)).toBeNull();
  });
  it('rejects data of the wrong shape', () => {
    for (const bad of [null, 5, 'x', [], {}, { counts: [] }, { counts: 'x' }, { counts: null }]) {
      expect(parseExposure(bad)).toBeNull();
    }
  });
  it('drops entries that are not positive whole numbers, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const raw = { counts: { ok: 4, zero: 0, neg: -1, frac: 1.5, str: '2', nan: NaN, inf: Infinity } };
    expect(parseExposure(raw)).toEqual({ ok: 4 });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
  it('is safe against a prototype-polluting key', () => {
    const raw = JSON.parse('{"counts":{"__proto__":3,"a":1}}');
    const out = parseExposure(raw)!;
    expect(Object.keys(out)).toEqual(['a']);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
