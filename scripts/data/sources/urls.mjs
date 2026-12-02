/**
 * Where the open sources live.
 *
 * kaikki.org publishes one JSON Lines extract of Wiktionary per language, named after the
 * English language name with spaces removed. These URL patterns follow that convention but
 * are UNVERIFIED from this repo's build environment (kaikki.org was unreachable there);
 * see README.md in this folder.
 */

/** Wiktionary language names (as kaikki.org spells them) for every language the pipeline reads. */
export const KAIKKI_NAMES = /** @type {const} */ ({
  en: 'English',
  de: 'German',
  nl: 'Dutch',
  af: 'Afrikaans',
  sv: 'Swedish',
  nb: 'Norwegian Bokmål',
  da: 'Danish',
  is: 'Icelandic',
});

/** @typedef {keyof typeof KAIKKI_NAMES} SourceLang */

/** @type {SourceLang[]} */
export const SOURCE_LANGS = /** @type {SourceLang[]} */ (Object.keys(KAIKKI_NAMES));

/** @param {string} code @returns {code is SourceLang} */
export const isSourceLang = (code) => Object.hasOwn(KAIKKI_NAMES, code);

/** @param {string} code @returns {string} */
export function kaikkiUrl(code) {
  if (!isSourceLang(code)) throw new Error(`unknown language code "${code}"`);
  const name = KAIKKI_NAMES[code];
  return `https://kaikki.org/dictionary/${encodeURIComponent(name)}/kaikki.org-dictionary-${encodeURIComponent(name.replace(/ /g, ''))}.jsonl`;
}

/**
 * FrequencyWords (hermitdave/FrequencyWords, 2018 OpenSubtitles lists): `word count` lines.
 * @param {string} code
 */
export const frequencyUrl = (code) =>
  `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${code}/${code}_50k.txt`;
