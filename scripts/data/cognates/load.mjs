import { readJsonlFile } from '../sources/jsonl.mjs';
import { slimEntry } from './entry.mjs';

/**
 * Stream kaikki.org extract files and slim their entries (see `entry.mjs`), one file per language.
 * Entries with no proto roots, no ancestors and no translations can never affect the grouping, so
 * they are dropped to keep multi-gigabyte extracts small in memory.
 *
 * @param {Partial<Record<string, string>>} files language code to local JSONL path
 * @returns {Promise<import('./entry.mjs').SlimEntry[]>}
 */
export async function loadEntries(files) {
  /** @type {import('./entry.mjs').SlimEntry[]} */
  const out = [];
  for (const [lang, file] of Object.entries(files)) {
    if (file === undefined) continue;
    for await (const raw of readJsonlFile(file)) {
      const entry = slimEntry(raw, file);
      if (entry.lang !== lang) {
        throw new Error(`${file}: entry "${entry.word}" has lang_code "${entry.lang}", expected "${lang}"`);
      }
      if (entry.roots.length + entry.ancestors.length + entry.translations.length > 0) out.push(entry);
    }
  }
  return out;
}
