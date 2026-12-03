/**
 * Reduce a raw kaikki.org Wiktionary entry to the few fields cognate grouping needs.
 *
 * Fields of the kaikki.org JSONL schema that this relies on (one JSON object per entry):
 * - `word` (string), `lang_code` (string, e.g. `de`, `nb`), `pos` (string, e.g. `noun`, `verb`)
 * - `etymology_templates`: list of `{ name, args, expansion }`; for `inh`/`der` templates
 *   `args["1"]` is the descendant language code, `args["2"]` the ancestor language code and
 *   `args["3"]` the ancestor term (reconstructed terms start with `*`)
 * - `senses[].glosses` (list of strings) for the English gloss
 * - `translations`: list of `{ lang_code, word, sense }` on English entries (kaikki also nests
 *   `translations` under `senses[]`; both places are read)
 * The schema is cited from the maintainers' published description; the live extracts have not
 * been inspected from this environment (see README.md).
 *
 * Roots are keyed `<proto-lang>:<lemma>`, e.g. `gem-pro:hūsą`.
 */

/** Proto-languages whose lemma is a cognate root. */
export const ROOT_LANGS = ['gem-pro', 'gmw-pro'];
const ETYMOLOGY_TEMPLATES = new Set(['inh', 'der', 'inh+', 'der+']);

/**
 * @typedef {object} SlimEntry
 * @property {string} word
 * @property {string} lang
 * @property {string} pos
 * @property {string[]} roots `<proto-lang>:<lemma>` keys, de-duplicated, in template order
 * @property {{ lang: string, word: string }[]} ancestors inh/der ancestors that are not proto-languages
 * @property {string | null} gloss first English gloss
 * @property {{ lang: string, word: string }[]} translations
 */

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const isText = (v) => typeof v === 'string' && v !== '';

/**
 * @param {Record<string, unknown>} raw
 * @param {string} source file name for error messages
 * @returns {SlimEntry}
 */
export function slimEntry(raw, source) {
  const label = isText(raw.word) ? `${source}: "${raw.word}"` : source;
  if (!isText(raw.word)) throw new Error(`${source}: entry has no "word" string`);
  if (!isText(raw.lang_code)) throw new Error(`${label}: missing "lang_code"`);
  if (!isText(raw.pos)) throw new Error(`${label}: missing "pos"`);
  const word = raw.word;
  const lang = raw.lang_code;

  const templates = raw.etymology_templates ?? [];
  if (!Array.isArray(templates)) throw new Error(`${label}: "etymology_templates" is not a list`);

  /** @type {Set<string>} */
  const roots = new Set();
  /** @type {SlimEntry['ancestors']} */
  const ancestors = [];
  for (const t of templates) {
    if (!isObject(t) || typeof t.name !== 'string' || (t.args !== undefined && !isObject(t.args))) {
      throw new Error(`${label}: malformed entry in "etymology_templates"`);
    }
    if (!ETYMOLOGY_TEMPLATES.has(t.name) || !t.args) continue;
    const { 1: from, 2: ancestorLang, 3: term } = /** @type {Record<string, unknown>} */ (t.args);
    if (from !== lang || !isText(ancestorLang) || !isText(term)) continue;
    if (ROOT_LANGS.includes(ancestorLang)) {
      roots.add(`${ancestorLang}:${term.normalize('NFC').replace(/^\*/, '')}`);
    } else {
      ancestors.push({ lang: ancestorLang, word: term.normalize('NFC') });
    }
  }

  /** @type {string | null} */
  let gloss = null;
  /** @type {SlimEntry['translations']} */
  const translations = [];
  const collect = (/** @type {unknown} */ list) => {
    if (!Array.isArray(list)) return;
    for (const tr of list) {
      if (isObject(tr) && isText(tr.lang_code) && isText(tr.word)) {
        translations.push({ lang: tr.lang_code, word: tr.word.normalize('NFC') });
      }
    }
  };
  collect(raw.translations);
  if (Array.isArray(raw.senses)) {
    for (const sense of raw.senses) {
      if (!isObject(sense)) continue;
      if (gloss === null && Array.isArray(sense.glosses) && isText(sense.glosses[0])) gloss = sense.glosses[0];
      collect(sense.translations);
    }
  }

  return { word: word.normalize('NFC'), lang, pos: raw.pos, roots: [...roots], ancestors, gloss, translations };
}
