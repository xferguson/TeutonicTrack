/**
 * Spot-check of the 14 core words in data/sample/threads.json, run over HAND-MADE fixtures
 * (scripts/data/cognates/fixtures/, see its README). It proves the pipeline, not Wiktionary's data.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseFrequencyList } from '../sources/frequency.mjs';
import { buildThreads } from './group.mjs';
import { loadEntries } from './load.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const fixtures = join(here, 'fixtures');
const LANGS = ['en', 'de', 'nl', 'af', 'sv', 'nb', 'da', 'is'] as const;

type Sample = { id: string; tier: string; forms: Record<string, string> };
const sample: Sample[] = JSON.parse(readFileSync(join(here, '../../../data/sample/threads.json'), 'utf8'));
const core = sample.filter((t) => t.tier === 'core');

/** The only non-cognates among the core words: Swedish/Norwegian/Danish/Icelandic say "sun" with *sōwelą. */
const DIVERGENT: Record<string, string[]> = { sun: ['sv', 'nb', 'da', 'is'] };

let threads: ReturnType<typeof buildThreads>;
beforeAll(async () => {
  const files = Object.fromEntries(LANGS.map((l) => [l, join(fixtures, `${l}.jsonl`)]));
  const entries = await loadEntries(files);
  const frequency = parseFrequencyList(readFileSync(join(fixtures, 'frequency-en.txt'), 'utf8'), 'frequency-en.txt');
  threads = buildThreads({ entries, frequency });
});

describe('spot-check: the 14 core sample words', () => {
  it('has 14 core words in the sample', () => {
    expect(core).toHaveLength(14);
  });

  it.each(core.map((t) => [t.id, t] as const))('%s is grouped with the sample form in every language', (_id, word) => {
    // "house" also has a verb thread, so pick the thread whose German form is the sample's.
    const t = threads.find((c) => c.word === word.forms.en && c.forms.de?.[0]?.word === word.forms.de);
    expect(t, `${word.id}: no thread for the sample forms`).toBeDefined();
    for (const lang of LANGS.filter((l) => l !== 'en')) {
      const expectDivergent = DIVERGENT[word.id]?.includes(lang) ?? false;
      expect(t!.forms[lang]![0], `${word.id}/${lang}`).toMatchObject({ word: word.forms[lang], divergent: expectDivergent });
    }
  });

  it('puts a Proto-Germanic root on every core thread', () => {
    for (const w of core) {
      const t = threads.find((c) => c.word === w.forms.en && c.root !== null);
      expect(t?.root, w.id).toMatch(/^gem-pro:/);
    }
  });

  it('keeps the divergent synonym after the cognate (Heim after Haus)', () => {
    const house = threads.find((t) => t.id === 'house-noun')!;
    expect(house.forms.de!.map((f) => [f.word, f.divergent])).toEqual([
      ['Haus', false],
      ['Heim', true],
    ]);
    expect(house.forms.de![1]).toMatchObject({ reason: 'different-root' });
  });

  it('ranks by English frequency, most frequent first, unlisted last', () => {
    const ranked = threads.filter((t) => t.rank !== null).map((t) => t.word);
    expect(ranked.slice(0, 4)).toEqual(['come', 'give', 'day', 'house']);
    const ranks = threads.map((t) => t.rank);
    const firstNull = ranks.indexOf(null);
    expect(firstNull === -1 || ranks.slice(firstNull).every((r) => r === null)).toBe(true);
  });

  it('is not thrown by a second German "Haus" entry that has no etymology (duplicate lemma)', () => {
    expect(threads.find((t) => t.id === 'house-noun')!.forms.de![0]).toMatchObject({ word: 'Haus', divergent: false });
  });

  it('keeps the English verb "house" as its own thread, with its translation flagged', () => {
    const verb = threads.find((t) => t.id === 'house-verb')!;
    expect(verb.forms.de).toEqual([{ word: 'beherbergen', divergent: true, reason: 'no-evidence' }]);
  });
});
