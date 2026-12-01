/**
 * Node-only loader for the shipped catalogue. Validation lives in the browser-safe `schema.mjs`.
 */
import { readFileSync } from 'node:fs';
import { parseCatalogue } from './schema.mjs';

/** @typedef {import('./schema.mjs').Catalogue} Catalogue */

export const CATALOGUE_URL = new URL('../../../data/rules/catalogue.json', import.meta.url);

/**
 * Read and validate the shipped catalogue.
 * @param {URL | string} [path]
 * @returns {Catalogue}
 */
export function loadCatalogue(path = CATALOGUE_URL) {
  return parseCatalogue(JSON.parse(readFileSync(path, 'utf8')));
}
