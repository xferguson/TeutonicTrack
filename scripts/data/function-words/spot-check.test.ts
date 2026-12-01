/**
 * Spot-check of the 10 function words in data/sample/threads.json, run over HAND-MADE fixtures
 * (scripts/data/function-words/fixtures/, see its README). It proves the pipeline, not Wiktionary's data.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildFunctionThreads } from './build.mjs';
import { loadFunctionEntries } from './load.mjs';

const here = dirname(fileURLToPath(import.meta.url));
type Sample = { id: string; tier: string; forms: Record<string, string> };
const sample: Sample[] = JSON.parse(readFileSync(join(here, '../../../data/sample/threads.json'), 'utf8'));
const functionWords = sample.filter((t) => t.tier === 'function');

let threads: ReturnType<typeof buildFunctionThreads>['bySubclass'][string];
beforeAll(async () => {
  const { bySubclass } = buildFunctionThreads(await loadFunctionEntries(join(here, 'fixtures', 'en.jsonl')));
  threads = Object.values(bySubclass).flat();
});

describe('spot-check: the function words in the sample', () => {
  it('has 10 function words in the sample', () => {
    expect(functionWords).toHaveLength(10);
  });

  it.each(functionWords.map((w) => [w.id, w] as const))('%s has the sample form in every language', (_id, word) => {
    const t = threads.find((c) => c.forms.en === word.forms.en);
    expect(t, `${word.id}: no thread`).toBeDefined();
    expect(t!.tier).toBe('function');
    expect(t!.forms).toEqual(word.forms);
  });
});
