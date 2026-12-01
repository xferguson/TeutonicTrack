/**
 * Sound-rule tagger: which regular correspondences does an English ↔ cognate pair show?
 *
 * A rule fires when its English pattern and its target pattern both match, each in its
 * stated position, at corresponding places in the two words. "Corresponding" means both
 * matches come after the same number of vowel groups (roughly: in the same syllable), which
 * lines up house/Haus and water/Wasser without a full alignment algorithm.
 * Precision matters more than recall: when in doubt, a rule does not fire.
 *
 * Usage: tagRules('water', 'Wasser', 'de') → ['t-ss']
 */
import { loadCatalogue } from './catalogue.mjs';

/** @typedef {import('./schema.mjs').Catalogue} Catalogue */
/** @typedef {import('./schema.mjs').Rule} Rule */
/** @typedef {import('./schema.mjs').Side} Side */
/** @typedef {import('./schema.mjs').Normalisation} Normalisation */
/** @typedef {{ start: number, end: number }} Span */
/** @typedef {{ en: Span, target: Span }} RuleMatch spans index the normalised forms */

const VOWELS = new Set('aeiouyäöüåæøáéíóúýàèëïòôûâêî');

/**
 * Fold case and/or diacritics.
 * - `case`: lower-cases the form (ß stays ß).
 * - `diacritics`: decomposes to NFD and drops every combining mark, so accents, umlaut dots
 *   and rings all go: á→a, é→e, í→i, ó→o, ú→u, ý→y, ä→a, ö→o, ü→u, å→a.
 *   Letters with no decomposition are kept as they are: ø, æ, þ, ð and ß.
 *   Write patterns for the folded form (for example `[ao]` covers å and ö, but `ø` stays `ø`).
 * @param {string} word
 * @param {readonly Normalisation[]} normalise
 */
export function normalise(word, normalise) {
  let out = word.normalize('NFC');
  if (normalise.includes('case')) out = out.toLowerCase();
  if (normalise.includes('diacritics')) out = out.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
  return out;
}

/**
 * A y before a vowel is a consonant (yes, beyond, lawyer); anywhere else it is a vowel.
 * @param {string} word @param {number} i
 */
function isVowelAt(word, i) {
  const ch = word[i].toLowerCase();
  if (ch === 'y') return !(i + 1 < word.length && VOWELS.has(word[i + 1].toLowerCase()));
  return VOWELS.has(ch);
}

/**
 * Number of vowel groups that start before `index`.
 * @param {string} word
 * @param {number} index
 */
export function vowelGroupsBefore(word, index) {
  let groups = 0;
  let inVowel = false;
  for (let i = 0; i < index; i++) {
    const vowel = isVowelAt(word, i);
    if (vowel && !inVowel) groups++;
    inVowel = vowel;
  }
  return groups;
}

/** @param {Span} span @param {number} length @param {Side['position']} position */
function inPosition(span, length, position) {
  switch (position) {
    case 'initial':
      return span.start === 0;
    case 'final':
      return span.end === length;
    case 'medial':
      return span.start > 0 && span.end < length;
    case 'any':
      return true;
  }
}

/** @type {Map<string, RegExp>} */
const regexCache = new Map();

/** @param {string} word @param {Side} side @returns {Span[]} */
function findSpans(word, side) {
  let re = regexCache.get(side.pattern);
  if (!re) {
    re = new RegExp(side.pattern, 'gu');
    regexCache.set(side.pattern, re);
  }
  /** @type {Span[]} */
  const spans = [];
  for (const m of word.matchAll(re)) {
    const span = { start: m.index, end: m.index + m[0].length };
    if (span.end > span.start && inPosition(span, word.length, side.position)) spans.push(span);
  }
  return spans;
}

/**
 * Where (if anywhere) a single rule shows in a pair. Ignores the rule's languages.
 * @param {Rule} rule
 * @param {string} en
 * @param {string} target
 * @returns {RuleMatch | null}
 */
export function matchRule(rule, en, target) {
  const folds = rule.normalise ?? [];
  const e = normalise(en, folds);
  const t = normalise(target, folds);
  const enSpans = findSpans(e, rule.en);
  if (!enSpans.length) return null;
  const targetSpans = findSpans(t, rule.target);
  for (const enSpan of enSpans) {
    const groups = vowelGroupsBefore(e, enSpan.start);
    const targetSpan = targetSpans.find((s) => vowelGroupsBefore(t, s.start) === groups);
    if (targetSpan) return { en: enSpan, target: targetSpan };
  }
  return null;
}

/** @type {Catalogue | undefined} */
let shipped;

/**
 * Ids of the regular sound correspondences an English form and its cognate show,
 * in catalogue order, without duplicates.
 * @param {string} en English form
 * @param {string} target cognate form in `lang`
 * @param {string} lang target language code
 * @param {Catalogue} [catalogue] defaults to `data/rules/catalogue.json`
 * @returns {string[]}
 */
export function tagRules(en, target, lang, catalogue) {
  const { rules } = catalogue ?? (shipped ??= loadCatalogue());
  /** @type {string[]} */
  const ids = [];
  for (const rule of rules) {
    if (!(/** @type {readonly string[]} */ (rule.languages).includes(lang))) continue;
    if (ids.includes(rule.id)) continue;
    if (matchRule(rule, en, target)) ids.push(rule.id);
  }
  return ids;
}
