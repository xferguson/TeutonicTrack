#!/usr/bin/env node
/**
 * Group the cached sources into draft cognate threads.
 * Usage: node scripts/data/cognates/cli.mjs [cacheDir] [outFile]
 *   defaults: data/source-cache, data/threads/draft-cognates.json
 * Reads only the cache (run scripts/data/sources/cli.mjs first); never touches the network.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { parseFrequencyList } from '../sources/frequency.mjs';
import { SOURCE_LANGS } from '../sources/urls.mjs';
import { buildThreads, withCognates } from './group.mjs';
import { loadEntries } from './load.mjs';

const MIN_COGNATE_LANGUAGES = 2;
const cacheDir = process.argv[2] ?? 'data/source-cache';
const outFile = process.argv[3] ?? 'data/threads/draft-cognates.json';

const files = Object.fromEntries(SOURCE_LANGS.map((l) => [l, join(cacheDir, `kaikki-${l}.jsonl`)]));
const entries = await loadEntries(files);
const frequency = parseFrequencyList(readFileSync(join(cacheDir, 'frequency-en.txt'), 'utf8'), 'frequency-en.txt');
const threads = withCognates(buildThreads({ entries, frequency }), MIN_COGNATE_LANGUAGES);

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify(threads, null, 2)}\n`);
console.log(`${threads.length} draft threads written to ${outFile}`);
