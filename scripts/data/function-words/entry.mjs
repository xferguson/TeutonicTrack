import { slimEntry } from '../cognates/entry.mjs';

/**
 * Reduce a raw kaikki.org entry for the function-word inventory.
 *
 * Reuses D2's reduction (`word`, `lang`, `pos`, first English `gloss`, `translations`) and adds
 * `categories`: the names in the entry's `categories` and in each sense's `categories`, in order,
 * de-duplicated. A category is `{ name }` in kaikki.org's output (a bare string is also accepted).
 * The category field names are cited from the maintainers' description and are UNVERIFIED
 * against the live extract (see README.md).
 *
 * @typedef {import('../cognates/entry.mjs').SlimEntry & { categories: string[] }} FunctionEntry
 * @param {Record<string, unknown>} raw
 * @param {string} source file name for error messages
 * @returns {FunctionEntry}
 */
export function functionEntry(raw, source) {
  const slim = slimEntry(raw, source);
  const label = `${source}: "${slim.word}"`;

  /** @type {Set<string>} */
  const names = new Set();
  const collect = (/** @type {unknown} */ list) => {
    if (list === undefined) return;
    if (!Array.isArray(list)) throw new Error(`${label}: "categories" is not a list`);
    for (const c of list) {
      const name = typeof c === 'string' ? c : c !== null && typeof c === 'object' ? /** @type {{ name?: unknown }} */ (c).name : undefined;
      if (typeof name === 'string' && name !== '') names.add(name);
    }
  };
  collect(raw.categories);
  if (Array.isArray(raw.senses)) {
    for (const sense of raw.senses) {
      if (sense !== null && typeof sense === 'object') collect(/** @type {{ categories?: unknown }} */ (sense).categories);
    }
  }
  return { ...slim, categories: [...names] };
}
