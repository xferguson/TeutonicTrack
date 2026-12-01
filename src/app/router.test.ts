import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

describe('parseRoute', () => {
  it('reads known routes with or without a slash', () => {
    expect(parseRoute('#/settings')).toBe('settings');
    expect(parseRoute('#journey')).toBe('journey');
  });
  it('falls back to the Loom for empty or unknown hashes', () => {
    expect(parseRoute('')).toBe('loom');
    expect(parseRoute('#/nope')).toBe('loom');
  });
});
