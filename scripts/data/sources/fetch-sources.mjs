import { join } from 'node:path';
import { fetchCached } from './cache.mjs';
import { frequencyUrl, kaikkiUrl, SOURCE_LANGS } from './urls.mjs';

/** @typedef {import('./cache.mjs').CachedFile} CachedFile */
/** @typedef {import('./cache.mjs').FetchFn} FetchFn */
/** @typedef {import('./urls.mjs').SourceLang} SourceLang */

/**
 * Fetch (or reuse from the cache) every source the cognate grouping reads:
 * the kaikki.org extract of each language, and the English FrequencyWords list.
 *
 * @param {{ cacheDir: string, fetchFn: FetchFn, langs?: SourceLang[], pins?: Partial<Record<string, string>> }} opts
 *   `pins` maps a language code, or `freq-en`, to an expected SHA-256 hex digest.
 * @returns {Promise<{ kaikki: Partial<Record<SourceLang, CachedFile>>, frequency: { en: CachedFile } }>}
 */
export async function fetchSources({ cacheDir, fetchFn, langs = SOURCE_LANGS, pins = {} }) {
  /** @type {Partial<Record<SourceLang, CachedFile>>} */
  const kaikki = {};
  for (const lang of langs) {
    kaikki[lang] = await fetchCached({
      url: kaikkiUrl(lang),
      file: join(cacheDir, `kaikki-${lang}.jsonl`),
      fetchFn,
      expectedSha256: pins[lang],
    });
  }
  const en = await fetchCached({
    url: frequencyUrl('en'),
    file: join(cacheDir, 'frequency-en.txt'),
    fetchFn,
    expectedSha256: pins['freq-en'],
  });
  return { kaikki, frequency: { en } };
}
