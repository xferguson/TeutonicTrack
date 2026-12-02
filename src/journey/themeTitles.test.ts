import { describe, expect, it } from 'vitest';
import branches from '../../data/words/branches.json';
import { nodeTitle, THEME_TITLES } from './themeTitles';

const norm = (s: string) => s.replace(/_/g, '-');

describe('THEME_TITLES', () => {
  it('covers every D5 category', () => {
    const missing = [...new Set(branches.map((b) => norm(b.category)))].filter((c) => !(c in THEME_TITLES));
    expect(missing).toEqual([]);
  });
});

describe('nodeTitle', () => {
  it('numbers nodes of a themed branch', () => {
    expect(nodeTitle('core', 'climate-scenery', 2, 5)).toBe('Weather and landscape 2');
    expect(nodeTitle('core', 'verbs', 14, 20)).toBe('Verbs 14');
  });

  it('labels little-word branches', () => {
    expect(nodeTitle('little', 'time', 1, 1)).toBe('Little words: time');
    expect(nodeTitle('little', 'time', 2, 3)).toBe('Little words: time 2');
  });

  it('accepts underscore or hyphen themes', () => {
    expect(nodeTitle('core', 'climate_scenery', 1, 2)).toBe('Weather and landscape 1');
  });

  it('falls back to a readable title for an unknown theme', () => {
    expect(nodeTitle('core', 'odd-theme', 1, 2)).toBe('Odd theme 1');
  });
});
