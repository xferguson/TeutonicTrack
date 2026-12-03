/**
 * Sound-rule tagger: which regular correspondences does an English ↔ cognate pair show?
 *
 * The matching itself is pure and lives in `match-rule.mjs`; this module adds the catalogue loop and file loading.
 *
 * Usage: tagRules('water', 'Wasser', 'de') → ['t-ss']
 */
import { loadCatalogue } from './catalogue.mjs';
import { looksCognate, matchRule } from './match-rule.mjs';

/** @typedef {import('./schema.mjs').Catalogue} Catalogue */

/** @type {Catalogue | undefined} */
let shipped;

/** A sense note the sheet adds after the English word: dear (expensive), to deceive (trans.). */
const SENSE_NOTE = /\s*\([^)]*\)$/;

/** Reflexive pronouns the sheet puts before a verb (sich waschen, zich scheren). */
const REFLEXIVE = /^(?:sich|zich|seg|sig)\s+/i;

/**
 * Dutch -sch that the sheet still spells the old way, where modern Dutch has plain s:
 * visch, versch, vleesch, asch, wensch, wasschen, aschbakje, Engelschman.
 * It is old spelling when the sch ends the word or is followed by an ending or a common second part.
 * Modern Dutch keeps sch before a vowel inside a word (vriendschap, doodschieten), so that is left alone.
 */
const OLD_DUTCH_SCH = /(?<=.)sch(?=$|en$|man$|bakje$)/gi;

/**
 * Read a sheet pair as the words it stands for: no infinitive "to", no sense note, no reflexive pronoun, old Dutch spelling modernised.
 * Returns null for a pair that cannot be aligned letter by letter, a multi-word target.
 * @param {string} en @param {string} target @param {string} lang
 * @returns {{ en: string, target: string } | null}
 */
function readPair(en, target, lang) {
  const word = en.trim().replace(/^to\s+/i, '').replace(SENSE_NOTE, '');
  let form = target.trim().replace(REFLEXIVE, '');
  if (/\s/.test(form)) return null;
  if (lang === 'nl') form = form.replace(OLD_DUTCH_SCH, 's');
  return { en: word, target: form };
}

/**
 * Ids of the regular sound correspondences an English form and its cognate show,
 * in catalogue order, without duplicates. Words that do not look related show none.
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
  const pair = readPair(en, target, lang);
  if (!pair || !looksCognate(pair.en, pair.target)) return ids;
  for (const rule of rules) {
    if (!(/** @type {readonly string[]} */ (rule.languages).includes(lang))) continue;
    if (ids.includes(rule.id)) continue;
    if (matchRule(rule, pair.en, pair.target)) ids.push(rule.id);
  }
  return ids;
}
