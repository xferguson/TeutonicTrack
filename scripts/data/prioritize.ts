import type { LanguageCode } from './languages.ts';
import type { Pos, Word } from './wordlist.ts';

/** Zipf-scale frequency per language (0 or missing = unknown). */
export type Zipf = Partial<Record<LanguageCode, number>>;
export type Weights = Partial<Record<LanguageCode, number>>;

/**
 * How much each language's frequency counts. English is the learner's own language and the pivot
 * of every thread; German and Dutch are the large core; the Nordic languages are smaller corpora.
 * Afrikaans has no frequency data and so no weight.
 */
export const WEIGHTS: Weights = { en: 3, de: 2, nl: 2, sv: 1, da: 1, nb: 1, is: 0.5 };

/** Weighted mean Zipf frequency over the languages that have data. */
export function weightedScore(zipf: Zipf, weights: Weights = WEIGHTS): number {
  let sum = 0;
  let total = 0;
  for (const [lang, w] of Object.entries(weights) as [LanguageCode, number][]) {
    const z = zipf[lang];
    if (z && z > 0) {
      sum += z * w;
      total += w;
    }
  }
  return total ? sum / total : 0;
}

/** Bodmer's order: the little words first, then the core vocabulary. */
export type Tier = 'little' | 'core';
const TIER_OF: Record<Pos, Tier> = { adverb: 'little', noun: 'core', verb: 'core', adjective: 'core' };
const TIER_ORDER: Tier[] = ['little', 'core'];

export interface Node {
  id: string;
  wordIds: string[];
  score: number;
}
export interface Branch {
  id: string;
  tier: Tier;
  category: string;
  score: number;
  nodes: Node[];
}

const MIN_NODE = 8;
const BRANCH_SCORE_TOP = 10;
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Split `items` into evenly sized chunks of 8–15 (one chunk when there are fewer than 8). */
function chunk<T>(items: T[]): T[][] {
  const k = Math.max(1, Math.floor(items.length / MIN_NODE));
  const base = Math.floor(items.length / k);
  const extra = items.length % k;
  const out: T[][] = [];
  let at = 0;
  for (let i = 0; i < k; i++) {
    const size = base + (i < extra ? 1 : 0);
    out.push(items.slice(at, at + size));
    at += size;
  }
  return out;
}

/**
 * Group words into Journey branches: one per theme (sheet category), little words before core words,
 * themes ranked by the weighted frequency of their commonest words. Inside a branch the commonest
 * words come first, in nodes of 8–15. Ties break on id so the output is reproducible.
 */
export function buildBranches(words: Word[], freq: Record<string, Zipf>, weights: Weights = WEIGHTS): Branch[] {
  const score = (w: Word) => weightedScore(freq[w.id] ?? {}, weights);
  const groups = new Map<string, { tier: Tier; category: string; words: Word[] }>();
  for (const w of words) {
    const tier = TIER_OF[w.pos];
    const key = `${tier}-${w.category}`;
    if (!groups.has(key)) groups.set(key, { tier, category: w.category, words: [] });
    groups.get(key)!.words.push(w);
  }
  const branches = [...groups.entries()].map(([id, g]) => {
    const ranked = g.words
      .map((w) => ({ id: w.id, score: score(w) }))
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    const nodes = chunk(ranked).map((c, i) => ({
      id: `${id}-${i + 1}`,
      wordIds: c.map((x) => x.id),
      score: mean(c.map((x) => x.score)),
    }));
    return { id, tier: g.tier, category: g.category, score: mean(ranked.slice(0, BRANCH_SCORE_TOP).map((x) => x.score)), nodes };
  });
  return branches.sort(
    (a, b) =>
      TIER_ORDER.indexOf(a.tier) - TIER_ORDER.indexOf(b.tier) || b.score - a.score || a.id.localeCompare(b.id),
  );
}
