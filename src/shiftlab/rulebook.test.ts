import { describe, expect, it, vi } from 'vitest';
import { parseRulebook, serialiseRulebook } from './rulebook';

describe('parseRulebook', () => {
  it('reads a list of learned rule ids, once each', () => {
    expect(parseRulebook({ learned: ['t-z', 't-ss', 't-z'] })).toEqual(new Set(['t-z', 't-ss']));
    expect(parseRulebook({ learned: [] })).toEqual(new Set());
  });
  it('rejects data of the wrong shape', () => {
    for (const bad of [undefined, null, 3, 'x', [], {}, { learned: 'x' }, { learned: {} }]) {
      expect(parseRulebook(bad)).toBeNull();
    }
  });
  it('drops entries that are not clean ids, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(parseRulebook({ learned: ['t-z', 7, '', ' x', null] })).toEqual(new Set(['t-z']));
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('serialiseRulebook', () => {
  it('round-trips through parseRulebook', () => {
    const learned = new Set(['a', 'b']);
    expect(serialiseRulebook(learned)).toEqual({ learned: ['a', 'b'] });
    expect(parseRulebook(serialiseRulebook(learned))).toEqual(learned);
  });
});
