/**
 * An index of slimmed entries (see `entry.mjs`) that answers one question: do two forms
 * descend from the same Proto-Germanic / Proto-West-Germanic root?
 *
 * - An entry's roots are its own `inh`/`der` proto roots plus those of any ancestor entry that is
 *   itself in the lexicon (Afrikaans `huis` derives from Dutch `huis`), followed transitively.
 *   Ancestors outside the loaded extracts (Old High German, Old Norse, ...) are ignored.
 * - Entries that cite two roots (Proto-West-Germanic and the Proto-Germanic it came from) join those
 *   roots into one group, so West Germanic and North Germanic forms meet.
 * - Duplicate lemmas (same language, word and part of speech) are merged.
 *
 * Caveat: one entry citing two unrelated roots (a blend) would join their groups.
 */

/**
 * @typedef {import('./entry.mjs').SlimEntry} SlimEntry
 * @typedef {{ lang: string, word: string, pos: string }} FormKey
 */

const SEP = '\u0000';
/** @param {string} lang @param {string} word */
const byWord = (lang, word) => `${lang}${SEP}${word}`;

/**
 * @param {SlimEntry[]} entries
 */
export function buildLexicon(entries) {
  /** @type {Map<string, SlimEntry[]>} entries per language and word, all parts of speech */
  const index = new Map();
  for (const entry of entries) {
    const key = byWord(entry.lang, entry.word);
    const list = index.get(key);
    if (list) list.push(entry);
    else index.set(key, [entry]);
  }

  /**
   * @param {string} lang @param {string} word @param {string | null} pos null for any part of speech
   * @param {Set<string>} visiting
   * @param {Set<string>} out
   */
  const collect = (lang, word, pos, visiting, out) => {
    const key = byWord(lang, word);
    if (visiting.has(key)) return;
    visiting.add(key);
    for (const entry of index.get(key) ?? []) {
      if (pos !== null && entry.pos !== pos) continue;
      collectEntry(entry, visiting, out);
    }
    visiting.delete(key);
  };

  /** @param {SlimEntry} entry @param {Set<string>} visiting @param {Set<string>} out */
  const collectEntry = (entry, visiting, out) => {
    for (const root of entry.roots) out.add(root);
    for (const a of entry.ancestors) collect(a.lang, a.word, null, visiting, out);
  };

  /** @param {FormKey} form @returns {string[]} sorted, de-duplicated */
  const resolveRoots = (form) => {
    /** @type {Set<string>} */
    const out = new Set();
    collect(form.lang, form.word, form.pos, new Set(), out);
    return [...out].sort();
  };

  // Union-find over root keys: every form joins all the roots it resolves to.
  /** @type {Map<string, string>} */
  const parent = new Map();
  /** @param {string} x @returns {string} */
  const find = (x) => {
    let r = x;
    while (parent.get(r) !== r) r = /** @type {string} */ (parent.get(r));
    parent.set(x, r);
    return r;
  };
  // Per entry, not per form: homographs with different etymologies must not drag their roots together.
  for (const entry of entries) {
    /** @type {Set<string>} */
    const own = new Set();
    collectEntry(entry, new Set([byWord(entry.lang, entry.word)]), own);
    const roots = [...own].sort();
    for (const r of roots) if (!parent.has(r)) parent.set(r, r);
    for (const r of roots.slice(1)) parent.set(find(r), find(/** @type {string} */ (roots[0])));
  }

  /** @type {Map<string, string[]>} members per union-find root */
  const members = new Map();
  for (const r of parent.keys()) {
    const top = find(r);
    const list = members.get(top);
    if (list) list.push(r);
    else members.set(top, [r]);
  }
  /** Representative of a group: a Proto-Germanic root when there is one, else the first by sort order. */
  const label = (/** @type {string} */ top) => {
    const all = /** @type {string[]} */ (members.get(top)).slice().sort();
    return all.find((r) => r.startsWith('gem-pro:')) ?? /** @type {string} */ (all[0]);
  };

  /** @param {FormKey} form @returns {string[]} the groups of all the form's roots, sorted */
  const groupsOf = (form) => [...new Set(resolveRoots(form).map((r) => label(find(r))))].sort();

  /** @param {FormKey} form @returns {string | null} a stable id shared by all cognates, or null without roots */
  const rootGroup = (form) => groupsOf(form)[0] ?? null;

  /** @param {FormKey} a @param {FormKey} b */
  const sharesRoot = (a, b) => {
    const gb = new Set(groupsOf(b));
    return groupsOf(a).some((g) => gb.has(g));
  };

  return { resolveRoots, rootGroup, sharesRoot };
}
