/**
 * Sound-rule tagger: which regular correspondences does an English ↔ cognate pair show?
 *
 * The matching itself is pure and lives in `match-rule.mjs`; this module adds the catalogue loop and file loading.
 *
 * Usage: tagRules('water', 'Wasser', 'de') → ['t-ss']
 */
import { loadCatalogue } from './catalogue.mjs';
import { matchRule } from './match-rule.mjs';

/** @typedef {import('./schema.mjs').Catalogue} Catalogue */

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
