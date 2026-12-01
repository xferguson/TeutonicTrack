/**
 * The function-word subclasses (Journey nodes group by these) and how an entry is assigned to one.
 *
 * One table is the source of truth. Each row names the Wiktionary categories (matched after the
 * language prefix, e.g. "English ", is removed) and kaikki.org parts of speech that put an entry in
 * the subclass. Rows are ordered most specific first: the first row an entry matches wins, so a
 * word that is both a modal and an auxiliary verb is a modal.
 * The category names are best knowledge of Wiktionary's naming and are UNVERIFIED against the
 * real extract (see README.md); unmatched entries are counted in the CLI report, not dropped silently.
 */

/** @type {{ id: string, categories: RegExp[], pos: string[] }[]} */
const TABLE = [
  { id: 'modal', categories: [/^modal verbs$/], pos: [] },
  { id: 'auxiliary', categories: [/^auxiliary verbs$/], pos: [] },
  { id: 'negation', categories: [/negat/], pos: [] },
  { id: 'quantifier', categories: [/^quantifiers$/], pos: [] },
  { id: 'adverb-time', categories: [/^(temporal|time) adverbs$/, /^adverbs of time$/], pos: [] },
  { id: 'adverb-place', categories: [/^(locative|place) adverbs$/, /^adverbs of place$/], pos: [] },
  { id: 'adverb-manner', categories: [/^manner adverbs$/, /^adverbs of manner$/], pos: [] },
  { id: 'pronoun', categories: [/pronouns$/], pos: ['pron'] },
  { id: 'article', categories: [/^articles$/], pos: ['art'] },
  { id: 'preposition', categories: [/^prepositions$/], pos: ['prep'] },
  { id: 'conjunction', categories: [/conjunctions$/], pos: ['conj'] },
  { id: 'numeral', categories: [/^(cardinal )?numerals$/, /^cardinal numbers$/], pos: ['num'] },
  { id: 'determiner', categories: [], pos: ['det'] },
];

/** Subclass ids in display order: the most basic first (pronouns, articles, ...). */
export const SUBCLASSES = ['pronoun', 'article', 'determiner', 'preposition', 'conjunction', 'auxiliary', 'modal', 'negation', 'quantifier', 'numeral', 'adverb-time', 'adverb-place', 'adverb-manner'];

/** @param {string} name e.g. "English modal verbs" -> "modal verbs" */
const stripLanguage = (name) => name.replace(/^\S+ /, '').toLowerCase();

/**
 * @param {{ pos: string, categories: string[] }} entry
 * @returns {string | null} a subclass id, or null when the entry is not a function word
 */
export function classifyEntry({ pos, categories }) {
  const names = categories.map(stripLanguage);
  for (const row of TABLE) {
    if (row.categories.some((re) => names.some((n) => re.test(n)))) return row.id;
  }
  for (const row of TABLE) {
    if (row.pos.includes(pos)) return row.id;
  }
  return null;
}
