/**
 * Tag the sample threads (`data/sample/threads.json`) with the sound rules the D1 engine finds,
 * using the same `tagThreads` the D4 build applies. Deterministic: run it again and nothing changes.
 *
 * Usage: node scripts/data/tag-sample.mjs
 *
 * @typedef {import('../../src/contracts/content').Thread} Thread
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { tagThreads } from './build.mjs';

const SAMPLE_FILE = new URL('../../data/sample/threads.json', import.meta.url);

/**
 * @param {Thread[]} threads
 * @returns {Thread[]}
 */
export function tagSample(threads) {
  return tagThreads(threads);
}

/** One line per field, with `forms` and `rules` on a single line, matching the hand-written file.
 * @param {Thread[]} threads
 * @returns {string}
 */
export function formatThreads(threads) {
  const inline = (/** @type {Record<string, unknown>} */ value) =>
    `{ ${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v).replace(/","/g, '", "')}`).join(', ')} }`;
  const blocks = threads.map((thread) => {
    const fields = Object.entries(thread).map(([key, value]) =>
      `    ${JSON.stringify(key)}: ${key === 'forms' || key === 'rules' ? inline(value) : JSON.stringify(value)}`,
    );
    return `  {\n${fields.join(',\n')}\n  }`;
  });
  return `[\n${blocks.join(',\n')}\n]\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const threads = JSON.parse(readFileSync(SAMPLE_FILE, 'utf8'));
  writeFileSync(SAMPLE_FILE, formatThreads(tagSample(threads)));
}
