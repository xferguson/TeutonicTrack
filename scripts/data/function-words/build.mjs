import { SOURCE_LANGS } from '../sources/urls.mjs';
import { SUBCLASSES, classifyEntry } from './subclasses.mjs';

/**
 * Build `tier: "function"` threads from English entries, grouped by subclass.
 *
 * - Each English entry is mapped to one subclass (`classifyEntry`); others are ignored.
 * - The English meaning is the entry's first gloss; with none, the word itself stands in (reported).
 * - Target-language forms come from the English entry's translation table: the first translation
 *   listed per language wins. Languages with no translation are simply absent (reported).
 * - Entries for the same word and subclass (several Wiktionary sections) are merged.
 * - A word in several subclasses (`that` as pronoun and conjunction) gets one thread each;
 *   the first subclass in `SUBCLASSES` order keeps the plain id, later ones are suffixed.
 * - A word with no translations at all is skipped (reported).
 *
 * @typedef {import('./entry.mjs').FunctionEntry} FunctionEntry
 * @typedef {{ id: string, tier: 'function', gloss: string, forms: Record<string, string> & { en: string } }} FunctionThread
 * @typedef {object} Report
 * @property {string[]} noTranslations words skipped for having no target-language form
 * @property {string[]} missingGloss words with no English gloss (the word is used instead)
 * @property {Record<string, number>} missingLangs per language, how many kept threads lack a form
 * @property {number} unsubclassedAdverbs adverb entries no subclass claimed (not time, place, manner or negation)
 *
 * @param {FunctionEntry[]} entries
 * @returns {{ bySubclass: Record<string, FunctionThread[]>, report: Report }}
 */
export function buildFunctionThreads(entries) {
  const targets = SOURCE_LANGS.filter((l) => l !== 'en');
  /** @type {Report} */
  const report = { noTranslations: [], missingGloss: [], missingLangs: {}, unsubclassedAdverbs: 0 };

  /** @type {Map<string, { subclass: string, word: string, gloss: string | null, forms: Record<string, string> }>} */
  const merged = new Map();
  for (const e of entries) {
    const subclass = classifyEntry(e);
    if (subclass === null) {
      if (e.pos === 'adv') report.unsubclassedAdverbs += 1;
      continue;
    }
    const key = `${subclass}\u0000${e.word}`;
    let m = merged.get(key);
    if (!m) {
      m = { subclass, word: e.word, gloss: null, forms: {} };
      merged.set(key, m);
    }
    m.gloss ??= e.gloss;
    for (const t of e.translations) {
      if (targets.includes(/** @type {any} */ (t.lang)) && !(t.lang in m.forms)) m.forms[t.lang] = t.word;
    }
  }

  /** @type {Record<string, FunctionThread[]>} */
  const bySubclass = {};
  const usedIds = new Set();
  for (const subclass of SUBCLASSES) {
    const group = [...merged.values()]
      .filter((m) => m.subclass === subclass)
      .sort((a, b) => a.word.toLowerCase().localeCompare(b.word.toLowerCase(), 'en') || a.word.localeCompare(b.word, 'en'));
    for (const m of group) {
      if (Object.keys(m.forms).length === 0) {
        report.noTranslations.push(m.word);
        continue;
      }
      if (m.gloss === null) report.missingGloss.push(m.word);
      for (const l of targets) if (!(l in m.forms)) report.missingLangs[l] = (report.missingLangs[l] ?? 0) + 1;

      const slug = m.word.toLowerCase().replace(/\s+/g, '-');
      let id = usedIds.has(slug) ? `${slug}-${subclass}` : slug;
      for (let n = 2; usedIds.has(id); n++) id = `${slug}-${subclass}-${n}`;
      usedIds.add(id);
      (bySubclass[subclass] ??= []).push({ id, tier: 'function', gloss: m.gloss ?? m.word, forms: { en: m.word, ...m.forms } });
    }
  }
  return { bySubclass, report };
}
