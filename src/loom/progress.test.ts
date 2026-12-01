import { describe, expect, it } from 'vitest';
import type { Thread } from '../contracts/content';
import { nextIndex, startIndex } from './progress';

const thread = (id: string): Thread => ({ id, tier: 'core', gloss: id, forms: { en: id } });
const threads = ['and', 'i', 'house'].map(thread);

describe('nextIndex', () => {
  it('moves to the following thread', () => {
    expect(nextIndex(0, 3)).toBe(1);
    expect(nextIndex(1, 3)).toBe(2);
  });

  it('wraps from the last thread back to the first', () => {
    expect(nextIndex(2, 3)).toBe(0);
  });

  it('stays put with a single thread', () => {
    expect(nextIndex(0, 1)).toBe(0);
  });
});

describe('startIndex', () => {
  it('starts at the first thread when there is no saved position', () => {
    expect(startIndex(threads, null)).toBe(0);
  });

  it('resumes at the saved thread', () => {
    expect(startIndex(threads, 'house')).toBe(2);
  });

  it('starts at the first thread when the saved thread no longer exists', () => {
    expect(startIndex(threads, 'gone')).toBe(0);
  });
});
