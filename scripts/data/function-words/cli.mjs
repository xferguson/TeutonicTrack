#!/usr/bin/env node
/**
 * Extract the function-word inventory from the cached English kaikki.org extract.
 * Usage: node scripts/data/function-words/cli.mjs [cacheDir] [outDir]
 *   defaults: data/source-cache, data/threads  (writes data/threads/function-<subclass>.json)
 * Reads only the cache (run scripts/data/sources/cli.mjs first); never touches the network.
 */
import { join } from 'node:path';
import { buildFunctionThreads } from './build.mjs';
import { loadFunctionEntries } from './load.mjs';
import { writeFunctionThreads } from './write.mjs';

const cacheDir = process.argv[2] ?? 'data/source-cache';
const outDir = process.argv[3] ?? 'data/threads';

const entries = await loadFunctionEntries(join(cacheDir, 'kaikki-en.jsonl'));
const { bySubclass, report } = buildFunctionThreads(entries);
const files = writeFunctionThreads(bySubclass, outDir);

for (const [subclass, threads] of Object.entries(bySubclass)) console.log(`${subclass}\t${threads.length}`);
console.log(`${files.length} files written to ${outDir}`);
console.log(`skipped, no translations: ${report.noTranslations.length}`);
console.log(`no English gloss (word used): ${report.missingGloss.length}`);
console.log(`adverbs no subclass claimed: ${report.unsubclassedAdverbs}`);
console.log(`threads missing a form, per language: ${JSON.stringify(report.missingLangs)}`);
