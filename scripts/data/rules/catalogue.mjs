/**
 * The sound-correspondence catalogue (`data/rules/catalogue.json`): types, schema check and loader.
 *
 * Each rule pairs an English-side pattern with a target-side pattern (JavaScript regular
 * expression sources, matched against lower-cased forms when the rule normalises case).
 * The catalogue is shared by the data pipeline's tagger and by the app (Why notes,
 * highlighting the letters that show a rule), so it is validated here rather than trusted.
 */
import { readFileSync } from 'node:fs';

/** @typedef {'de' | 'nl' | 'af' | 'sv' | 'nb' | 'da' | 'is'} TargetLang */
/** @typedef {'initial' | 'medial' | 'final' | 'any'} Position */
/** @typedef {'case' | 'diacritics'} Normalisation */
/** @typedef {{ pattern: string, position: Position }} Side */
/** @typedef {{ lang: TargetLang, en: string, target: string }} Example */
/**
 * @typedef {object} Rule
 * @property {string} id stable kebab-case id, as stored in `Thread.rules`
 * @property {string} title
 * @property {TargetLang[]} languages
 * @property {Normalisation[]} [normalise] folding applied to both forms before matching
 * @property {Side} en
 * @property {Side} target
 * @property {Example[]} examples cognate pairs that show the rule
 * @property {Example[]} [counterExamples] cognate pairs that must not be tagged with it
 * @property {string} why one or two plain sentences, in our own words
 */
/** @typedef {{ version: 1, rules: Rule[] }} Catalogue */

export const TARGET_LANGS = /** @type {const} */ (['de', 'nl', 'af', 'sv', 'nb', 'da', 'is']);
export const POSITIONS = /** @type {const} */ (['initial', 'medial', 'final', 'any']);
export const NORMALISATIONS = /** @type {const} */ (['case', 'diacritics']);
export const MIN_EXAMPLES_PER_LANGUAGE = 3;

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RULE_KEYS = ['id', 'title', 'languages', 'normalise', 'en', 'target', 'examples', 'counterExamples', 'why'];
const MAX_WHY_LENGTH = 300;

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
/** @param {unknown} v @returns {v is string} */
const isText = (v) => typeof v === 'string' && v.trim() !== '';
/** @param {readonly string[]} list @param {unknown} v */
const oneOf = (list, v) => typeof v === 'string' && list.includes(v);

/** @param {unknown} side @param {string} where @param {string[]} errors */
function checkSide(side, where, errors) {
  if (!isObject(side)) {
    errors.push(`${where}: must be an object with pattern and position`);
    return;
  }
  if (!isText(side.pattern)) {
    errors.push(`${where}.pattern: must be a non-empty string`);
  } else {
    try {
      if (new RegExp(side.pattern, 'u').test('')) errors.push(`${where}.pattern: must not match the empty string`);
    } catch (e) {
      errors.push(`${where}.pattern: invalid regular expression (${/** @type {Error} */ (e).message})`);
    }
  }
  if (!oneOf(POSITIONS, side.position)) {
    errors.push(`${where}.position: must be one of ${POSITIONS.join(', ')}`);
  }
}

/**
 * @param {unknown} list
 * @param {string} where
 * @param {unknown[]} languages
 * @param {string[]} errors
 * @returns {Map<string, number>} examples counted per language
 */
function checkExamples(list, where, languages, errors) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  if (!Array.isArray(list)) {
    errors.push(`${where}: must be an array`);
    return counts;
  }
  list.forEach((e, i) => {
    if (!isObject(e) || !isText(e.en) || !isText(e.target) || typeof e.lang !== 'string') {
      errors.push(`${where}[${i}]: must be { lang, en, target } with non-empty forms`);
      return;
    }
    const extra = Object.keys(e).filter((k) => !['lang', 'en', 'target'].includes(k));
    if (extra.length) errors.push(`${where}[${i}]: unknown field(s) ${extra.join(', ')}`);
    if (!languages.includes(e.lang)) {
      errors.push(`${where}[${i}]: language ${e.lang} is not in the rule's languages`);
      return;
    }
    counts.set(e.lang, (counts.get(e.lang) ?? 0) + 1);
  });
  return counts;
}

/** @param {unknown} rule @param {string} where @param {string[]} errors */
function checkRule(rule, where, errors) {
  if (!isObject(rule)) {
    errors.push(`${where}: must be an object`);
    return;
  }
  const unknown = Object.keys(rule).filter((k) => !RULE_KEYS.includes(k));
  if (unknown.length) errors.push(`${where}: unknown field(s) ${unknown.join(', ')}`);

  if (typeof rule.id !== 'string') errors.push(`${where}.id: missing`);
  else if (!ID.test(rule.id)) errors.push(`${where}.id: "${rule.id}" must be kebab-case`);
  if (!isText(rule.title)) errors.push(`${where}.title: must be a non-empty string`);

  /** @type {unknown[]} */
  let languages = [];
  if (!Array.isArray(rule.languages) || rule.languages.length === 0) {
    errors.push(`${where}.languages: must be a non-empty array`);
  } else {
    languages = rule.languages;
    for (const lang of languages) {
      if (!oneOf(TARGET_LANGS, lang)) errors.push(`${where}.languages: unknown target language ${String(lang)}`);
    }
    if (new Set(languages).size !== languages.length) errors.push(`${where}.languages: duplicate language`);
  }

  if (rule.normalise !== undefined) {
    if (!Array.isArray(rule.normalise) || rule.normalise.some((n) => !oneOf(NORMALISATIONS, n))) {
      errors.push(`${where}.normalise: must list only ${NORMALISATIONS.join(', ')}`);
    }
  }

  checkSide(rule.en, `${where}.en`, errors);
  checkSide(rule.target, `${where}.target`, errors);

  const counts = checkExamples(rule.examples, `${where}.examples`, languages, errors);
  for (const lang of languages) {
    if (typeof lang === 'string' && (counts.get(lang) ?? 0) < MIN_EXAMPLES_PER_LANGUAGE) {
      errors.push(`${where}.examples: need at least ${MIN_EXAMPLES_PER_LANGUAGE} for ${lang}`);
    }
  }
  if (rule.counterExamples !== undefined) {
    checkExamples(rule.counterExamples, `${where}.counterExamples`, languages, errors);
  }

  if (!isText(rule.why) || rule.why.length > MAX_WHY_LENGTH) {
    errors.push(`${where}.why: must be a non-empty string of at most ${MAX_WHY_LENGTH} characters`);
  } else if ((rule.why.match(/[.!?](?=\s|$)/g) ?? []).length > 2) {
    errors.push(`${where}.why: must be one or two sentences`);
  }
}

/**
 * Check a parsed catalogue against the schema.
 * @param {unknown} data
 * @returns {string[]} human-readable problems; empty when the catalogue is valid
 */
export function validateCatalogue(data) {
  /** @type {string[]} */
  const errors = [];
  if (!isObject(data)) return ['catalogue: must be an object'];
  if (data.version !== 1) errors.push('catalogue.version: must be 1');
  if (!Array.isArray(data.rules)) {
    errors.push('catalogue.rules: must be an array');
    return errors;
  }
  /** @type {Set<unknown>} */
  const seen = new Set();
  data.rules.forEach((rule, i) => {
    const where = `rules[${i}]${isObject(rule) && typeof rule.id === 'string' ? ` (${rule.id})` : ''}`;
    checkRule(rule, where, errors);
    if (isObject(rule)) {
      if (seen.has(rule.id)) errors.push(`${where}.id: duplicate id`);
      seen.add(rule.id);
    }
  });
  return errors;
}

/**
 * Validate and return a catalogue, or throw listing every problem.
 * @param {unknown} data
 * @returns {Catalogue}
 */
export function parseCatalogue(data) {
  const errors = validateCatalogue(data);
  if (errors.length) throw new Error(`Invalid rule catalogue:\n  ${errors.join('\n  ')}`);
  return /** @type {Catalogue} */ (data);
}

export const CATALOGUE_URL = new URL('../../../data/rules/catalogue.json', import.meta.url);

/**
 * Read and validate the shipped catalogue.
 * @param {URL | string} [path]
 * @returns {Catalogue}
 */
export function loadCatalogue(path = CATALOGUE_URL) {
  return parseCatalogue(JSON.parse(readFileSync(path, 'utf8')));
}
