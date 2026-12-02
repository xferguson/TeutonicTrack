// Usage: node scripts/data/build-sheet-threads.ts
// Turns data/words/words.json + data/words/branches.json into data/threads/<tier>-<theme>-<NN>.json
// and data/journey/branches.json. Needs no network; rerunning on unchanged input changes nothing.
import { readFileSync } from 'node:fs';
import { loadAppValidator } from './build.mjs';
import type { Branch } from './prioritize.ts';
import { buildSheetThreads, writeSheetThreads } from './sheet-threads.ts';
import type { Word } from './wordlist.ts';

const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
try {
  const built = buildSheetThreads({
    words: read('data/words/words.json') as Word[],
    branches: read('data/words/branches.json') as Branch[],
    sample: read('data/sample/threads.json'),
    validate: await loadAppValidator(),
  });
  writeSheetThreads(built, 'data/threads', 'data/journey/branches.json');
  const count = Object.values(built.files).reduce((n, t) => n + t.length, 0);
  console.log(`wrote ${Object.keys(built.files).length} files (${count} threads) to data/threads, and data/journey/branches.json`);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
