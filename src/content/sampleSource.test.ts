import { describe, expect, it } from 'vitest';
import raw from '../../data/sample/threads.json';
import { tagThreads } from '../../scripts/data/build.mjs';
import { loadCatalogue } from '../../scripts/data/rules/catalogue.mjs';
import { LANGUAGES } from '../lang/languages';
import { createRound } from '../loom/round';
import { sampleSource } from './sampleSource';
import { validateThreads } from './validate';

const ALL = LANGUAGES.map((l) => l.code);

describe('sample threads', () => {
  it('pass validation', () => {
    expect(() => validateThreads(raw)).not.toThrow();
  });

  it('number 20 to 24', () => {
    expect(raw.length).toBeGreaterThanOrEqual(20);
    expect(raw.length).toBeLessThanOrEqual(24);
  });

  it('each have a form in all 8 languages', () => {
    for (const t of validateThreads(raw)) expect(Object.keys(t.forms).sort(), t.id).toEqual([...ALL].sort());
  });

  it('come in Bodmer order: every function word before any core word', () => {
    const tiers = validateThreads(raw).map((t) => t.tier);
    expect(new Set(tiers)).toEqual(new Set(['function', 'core']));
    expect(tiers.lastIndexOf('function')).toBeLessThan(tiers.indexOf('core'));
  });

  it('have distinct English clues, so consecutive rounds are visibly different', () => {
    const en = validateThreads(raw).map((t) => t.forms.en);
    expect(new Set(en).size).toBe(en.length);
  });

  it('carry no invented why notes', () => {
    for (const t of validateThreads(raw)) expect(t.why, t.id).toBeUndefined();
  });

  // Stronger than "no tags": the tagger owns rules, so any hand-edited or stale tag fails here.
  it('carry exactly the rule tags the D1 tagger finds, all in the catalogue', () => {
    const known = new Set(loadCatalogue().rules.map((r) => r.id));
    const tagged = tagThreads(validateThreads(raw));
    for (const [i, t] of validateThreads(raw).entries()) {
      expect(t.rules, t.id).toEqual(tagged[i].rules);
      for (const ids of Object.values(t.rules ?? {})) for (const id of ids) expect(known.has(id), `${t.id}: ${id}`).toBe(true);
    }
  });

  it('capitalise German nouns and nothing else', () => {
    const nouns = new Set(['house', 'water', 'book', 'day', 'hand', 'mother', 'father', 'ship', 'sun']);
    for (const t of validateThreads(raw)) {
      const de = t.forms.de!;
      const capitalised = de[0] !== de[0].toLowerCase();
      expect(capitalised, `${t.id}: ${de}`).toBe(nouns.has(t.id));
    }
  });
});

describe('sampleSource', () => {
  it('loads the validated sample threads in file order', async () => {
    const threads = await sampleSource.loadThreads();
    expect(threads).toEqual(validateThreads(raw));
    expect(threads[0].id).toBe('and');
  });

  it('makes every polygon size playable for every thread', async () => {
    const others = ALL.filter((c) => c !== 'en');
    for (const thread of await sampleSource.loadThreads())
      for (let k = 1; k <= others.length; k++)
        expect(createRound(thread, others.slice(0, k)).corners).toHaveLength(k + 1);
  });
});
