#!/usr/bin/env node
/**
 * Download (or reuse from the cache) the kaikki.org extracts and the FrequencyWords list.
 * Usage: node scripts/data/sources/cli.mjs [cacheDir]   (default: data/source-cache)
 * Needs the network on first run only; reruns verify checksums and stay offline.
 */
import { fetchSources } from './fetch-sources.mjs';

const cacheDir = process.argv[2] ?? 'data/source-cache';
const result = await fetchSources({ cacheDir, fetchFn: (url) => fetch(url) });
for (const [lang, f] of Object.entries(result.kaikki)) {
  console.log(`${lang}\t${f.fromCache ? 'cached' : 'fetched'}\t${f.sha256}\t${f.file}`);
}
const { en } = result.frequency;
console.log(`freq-en\t${en.fromCache ? 'cached' : 'fetched'}\t${en.sha256}\t${en.file}`);
