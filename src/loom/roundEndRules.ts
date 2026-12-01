import catalogueJson from '../../data/rules/catalogue.json';
import { parseCatalogue } from '../../scripts/data/rules/schema.mjs';
import type { RuleCatalogue } from './roundEnd';

/**
 * The sound-correspondence catalogue, validated at the boundary.
 * Bundled by Vite, so it is precached with the app shell and works offline.
 */
export const ruleCatalogue: RuleCatalogue = parseCatalogue(catalogueJson);
