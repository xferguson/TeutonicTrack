/**
 * Pure sound-rule matching: does one rule show in an English ↔ cognate pair, and where?
 *
 * No file system and no imports, so both the data tagger (`tag-rules.mjs`) and the app
 * (the Transmuter) use this one matcher.
 *
 * A rule fires when its English pattern and its target pattern both match, each in its
 * stated position, at corresponding places in the two words. "Corresponding" means both
 * matches come after the same number of vowel groups (roughly: in the same syllable), which
 * lines up house/Haus and water/Wasser without a full alignment algorithm.
 * Precision matters more than recall: when in doubt, a rule does not fire.
 */

/** @typedef {import('./schema.mjs').Rule} Rule */
/** @typedef {import('./schema.mjs').Side} Side */
/** @typedef {import('./schema.mjs').Normalisation} Normalisation */
/** @typedef {{ start: number, end: number }} Span */
/** @typedef {{ en: Span, target: Span }} RuleMatch */
/** @typedef {{ text: string, starts: number[], ends: number[] }} Folded the folded text, and for each folded character where it starts and ends in the NFC written form */
/** @typedef {Pick<Rule, 'en' | 'target' | 'normalise'>} Matchable */

const VOWELS = new Set('aeiouyäöüåæøáéíóúýàèëïòôûâêî');

/**
 * Fold case and/or diacritics, remembering where each folded character came from.
 * - `case`: lower-cases the form (ß stays ß).
 * - `diacritics`: decomposes to NFD and drops every combining mark, so accents, umlaut dots
 *   and rings all go: á→a, é→e, í→i, ó→o, ú→u, ý→y, ä→a, ö→o, ü→u, å→a.
 *   Letters with no decomposition are kept as they are: ø, æ, þ, ð and ß.
 *   Write patterns for the folded form (for example `[ao]` covers å and ö, but `ø` stays `ø`).
 * @param {string} word
 * @param {readonly Normalisation[]} folds
 * @returns {Folded}
 */
export function foldWithMap(word, folds) {
  const written = word.normalize('NFC');
  /** @type {Folded} */
  const out = { text: '', starts: [], ends: [] };
  let i = 0;
  for (const ch of written) {
    let f = ch;
    if (folds.includes('case')) f = f.toLowerCase();
    if (folds.includes('diacritics')) f = f.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
    for (let k = 0; k < f.length; k++) {
      out.starts.push(i);
      out.ends.push(i + ch.length);
    }
    out.text += f;
    i += ch.length;
  }
  return out;
}

/**
 * The folded form of a word (see `foldWithMap`).
 * @param {string} word
 * @param {readonly Normalisation[]} folds
 */
export function normalise(word, folds) {
  return foldWithMap(word, folds).text;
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
 * The first pair of corresponding matches, with the folded forms they index.
 * @param {Matchable} rule
 * @param {string} en
 * @param {string} target
 */
function firstMatch(rule, en, target) {
  const folds = rule.normalise ?? [];
  const e = foldWithMap(en, folds);
  const t = foldWithMap(target, folds);
  const enSpans = findSpans(e.text, rule.en);
  if (!enSpans.length) return null;
  const targetSpans = findSpans(t.text, rule.target);
  for (const enSpan of enSpans) {
    const groups = vowelGroupsBefore(e.text, enSpan.start);
    const targetSpan = targetSpans.find((s) => vowelGroupsBefore(t.text, s.start) === groups);
    if (targetSpan) return { e, t, enSpan, targetSpan };
  }
  return null;
}

/**
 * Where (if anywhere) a single rule shows in a pair, as spans of the folded forms. Ignores the rule's languages.
 * @param {Matchable} rule
 * @param {string} en
 * @param {string} target
 * @returns {RuleMatch | null}
 */
export function matchRule(rule, en, target) {
  const m = firstMatch(rule, en, target);
  return m && { en: m.enSpan, target: m.targetSpan };
}

/** @param {Folded} f @param {Span} s @returns {Span} */
const toWritten = (f, s) => ({ start: f.starts[s.start], end: f.ends[s.end - 1] });

/**
 * Like `matchRule`, but the spans index the NFC forms as written, so a view can mark the changed letters.
 * @param {Matchable} rule
 * @param {string} en
 * @param {string} target
 * @returns {RuleMatch | null}
 */
export function locateRule(rule, en, target) {
  const m = firstMatch(rule, en, target);
  return m && { en: toWritten(m.e, m.enSpan), target: toWritten(m.t, m.targetSpan) };
}
