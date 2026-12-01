import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Thread } from '../../src/contracts/content';
import { formatThreads, tagSample } from './tag-sample.mjs';

const water: Thread = { id: 'water', tier: 'core', gloss: 'water', forms: { en: 'water', de: 'Wasser', nl: 'water' } };
const sampleFile = new URL('../../data/sample/threads.json', import.meta.url);

describe('tagSample', () => {
  it('adds the rules the D1 tagger finds, keyed by language', () => {
    const [t] = tagSample([water]);
    expect(t.rules?.de).toContain('t-ss');
  });

  it('leaves out `rules` when nothing fires, and never adds `why`', () => {
    const plain: Thread = { id: 'x', tier: 'core', gloss: 'x', forms: { en: 'x' } };
    const [t] = tagSample([plain]);
    expect('rules' in t).toBe(false);
    expect('why' in t).toBe(false);
  });

  it('is idempotent and does not mutate its input', () => {
    const once = tagSample([water]);
    expect(tagSample(once)).toEqual(once);
    expect('rules' in water).toBe(false);
  });
});

describe('formatThreads', () => {
  it('round-trips and ends with a newline', () => {
    const tagged = tagSample([water]);
    const text = formatThreads(tagged);
    expect(JSON.parse(text)).toEqual(tagged);
    expect(text.endsWith('\n')).toBe(true);
  });

  it('reproduces the committed sample file byte for byte', () => {
    const text = readFileSync(sampleFile, 'utf8');
    expect(formatThreads(JSON.parse(text))).toBe(text);
  });
});
