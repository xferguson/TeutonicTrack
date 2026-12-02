import { readJsonlFile } from '../sources/jsonl.mjs';
import { functionEntry } from './entry.mjs';

/**
 * Stream the cached English kaikki.org extract (see `scripts/data/sources/`) into function-word entries.
 * Only the English file is needed: target-language forms come from its translation tables.
 *
 * @param {string} file path to `kaikki-en.jsonl`
 * @returns {Promise<import('./entry.mjs').FunctionEntry[]>}
 */
export async function loadFunctionEntries(file) {
  /** @type {import('./entry.mjs').FunctionEntry[]} */
  const out = [];
  for await (const raw of readJsonlFile(file)) {
    const entry = functionEntry(raw, file);
    if (entry.lang !== 'en') throw new Error(`${file}: entry "${entry.word}" has lang_code "${entry.lang}", expected "en"`);
    out.push(entry);
  }
  return out;
}
