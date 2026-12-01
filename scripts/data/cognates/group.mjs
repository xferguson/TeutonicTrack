import { buildLexicon } from './lexicon.mjs';

/**
 * Cognate grouping: one thread per English word and part of speech.
 *
 * English counterparts come from the English entry's translation tables. A translation is a
 * cognate when it shares a Proto-Germanic / Proto-West-Germanic root with the English word
 * (see `lexicon.mjs`); otherwise it is kept and flagged `divergent`, with a reason:
 * - `different-root`: both sides have etymologies, and they do not meet;
 * - `no-evidence`: one side has no usable etymology, so cognacy cannot be shown.
 *
 * @typedef {import('./entry.mjs').SlimEntry} SlimEntry
 * @typedef {{ word: string, divergent: boolean, reason?: 'different-root' | 'no-evidence' }} Form
 * @typedef {object} Thread
 * @property {string} id `<english-word-lowercase>-<pos>`, with `-2`, `-3` on a collision
 * @property {string} word the English word
 * @property {string} pos
 * @property {string | null} gloss
 * @property {number | null} rank English frequency rank (1 = most frequent), null if unlisted
 * @property {string | null} root representative root of the English word, e.g. `gem-pro:hūsą`
 * @property {Record<string, Form[]>} forms per target language; cognates first, then divergent forms
 */

/** Target languages by default: everything the sources cover except English itself. */
const DEFAULT_LANGS = ['de', 'nl', 'af', 'sv', 'nb', 'da', 'is'];

/**
 * @param {{ entries: SlimEntry[], frequency: Map<string, { rank: number, count: number }>, langs?: string[] }} opts
 * @returns {Thread[]}
 */
export function buildThreads({ entries, frequency, langs = DEFAULT_LANGS }) {
  const lexicon = buildLexicon(entries);

  /** @type {Map<string, { word: string, pos: string, gloss: string | null, translations: SlimEntry['translations'] }>} */
  const english = new Map();
  for (const entry of entries) {
    if (entry.lang !== 'en') continue;
    const key = `${entry.word}\u0000${entry.pos}`;
    let g = english.get(key);
    if (!g) {
      g = { word: entry.word, pos: entry.pos, gloss: null, translations: [] };
      english.set(key, g);
    }
    g.gloss ??= entry.gloss;
    for (const t of entry.translations) {
      if (!g.translations.some((x) => x.lang === t.lang && x.word === t.word)) g.translations.push(t);
    }
  }

  /** @type {Omit<Thread, 'id'>[]} */
  const drafts = [];
  for (const g of english.values()) {
    const en = { lang: 'en', word: g.word, pos: g.pos };
    /** @type {Record<string, Form[]>} */
    const forms = {};
    for (const lang of langs) {
      const cognates = [];
      const divergent = [];
      for (const t of g.translations) {
        if (t.lang !== lang) continue;
        const form = { lang, word: t.word, pos: g.pos };
        if (lexicon.sharesRoot(en, form)) {
          cognates.push({ word: t.word, divergent: false });
        } else {
          const evidence = lexicon.resolveRoots(en).length > 0 && lexicon.resolveRoots(form).length > 0;
          divergent.push({ word: t.word, divergent: true, reason: evidence ? 'different-root' : 'no-evidence' });
        }
      }
      if (cognates.length + divergent.length > 0) forms[lang] = /** @type {Form[]} */ ([...cognates, ...divergent]);
    }
    if (Object.keys(forms).length === 0) continue;
    drafts.push({
      word: g.word,
      pos: g.pos,
      gloss: g.gloss,
      rank: frequency.get(g.word.toLowerCase())?.rank ?? null,
      root: lexicon.rootGroup(en),
      forms,
    });
  }

  drafts.sort(
    (a, b) =>
      (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.word.localeCompare(b.word, 'en') || a.pos.localeCompare(b.pos, 'en'),
  );

  /** @type {Map<string, number>} */
  const seen = new Map();
  return drafts.map((d) => {
    const base = `${d.word.toLowerCase()}-${d.pos}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return { id: n === 1 ? base : `${base}-${n}`, ...d };
  });
}

/**
 * Keep threads where at least `min` target languages have a cognate (non-divergent) form.
 * @param {Thread[]} threads @param {number} min
 * @returns {Thread[]}
 */
export function withCognates(threads, min) {
  return threads.filter((t) => Object.values(t.forms).filter((fs) => fs.some((f) => !f.divergent)).length >= min);
}
