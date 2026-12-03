// Usage: node scripts/data/odd-sets.ts
// Reads data/threads/*.json and appends Drift odd-one-out sets to data/drift/drift.json: meanings where three of
// the sheet's languages have forms that look alike and a fourth has one that does not (Danish Sky beside
// Wolke, wolk, moln). Re-running replaces the generated sets (ids start with `sheet-`) and touches nothing else.
// The sets are never edited by hand; change the finder and run this again.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { LangCode, Thread } from '../../src/contracts/content';
import type { OddSet } from '../../src/contracts/drift';
import { language } from '../../src/lang/languages.ts';

/** Only the languages the sheet gives (Afrikaans, Norwegian and Icelandic are drafted and unreviewed, so they never appear). */
export const SHEET_LANGS: readonly LangCode[] = ['en', 'de', 'nl', 'sv', 'da'];
/** The odd form is in a language the learner can trust, not English: English is the anchor of the whole app. */
const ODD_LANGS: readonly LangCode[] = ['de', 'nl', 'sv', 'da'];

/** The three comparison forms must each be within this edit distance of one another (0 = same, 1 = nothing shared). */
export const ALIKE_MAX = 0.6;
/** The odd form must be at least this far from every other form in the thread. */
export const ODD_MIN = 0.8;
/** The cut-off: the finder keeps its most confident candidates, never fewer than MIN_SETS and never more than MAX_SETS. */
export const MIN_SETS = 20;
export const MAX_SETS = 60;
/** Sound-rule tags are right most of the time, not always (data/words/rule-coverage.md), so they only nudge confidence. */
const TAG_BONUS = 0.02;

export interface Candidate {
  thread: Thread;
  odd: LangCode;
  /** the three comparison languages, in display order */
  alike: LangCode[];
  /** the fourth other language, left out of the set */
  omitted: LangCode;
  confidence: number;
}

const ARTICLE = /^(?:to|der|die|das|de|het|een|en|ett|et|att|at)\s+/;

/** The word itself: no article or infinitive marker, no bracketed qualifier, lower case, no accents. */
export function normalizeForm(form: string): string {
  return form
    .replace(/\([^)]*\)/g, '')
    .trim()
    .toLowerCase()
    .replace(ARTICLE, '')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

/** Edit distance over the length of the longer form, after normalising: 0 for the same word, 1 for nothing shared. */
export function formDistance(a: string, b: string): number {
  const x = normalizeForm(a);
  const y = normalizeForm(b);
  if (x === '' && y === '') return 0;
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[y.length] / Math.max(x.length, y.length);
}

const hasTags = (t: Thread, lang: LangCode) => (t.rules?.[lang]?.length ?? 0) > 0;

function candidateOf(t: Thread): Candidate | null {
  const forms: Partial<Record<LangCode, string>> = {};
  for (const l of SHEET_LANGS) {
    const f = t.forms[l];
    if (f === undefined || normalizeForm(f) === '' || /\s/.test(normalizeForm(f))) return null;
    forms[l] = f;
  }
  const dist = (a: LangCode, b: LangCode) => formDistance(forms[a] as string, forms[b] as string);
  let best: Candidate | null = null;
  for (const odd of ODD_LANGS) {
    if (hasTags(t, odd)) continue;
    const others = SHEET_LANGS.filter((l) => l !== odd);
    const farthest = Math.min(...others.map((l) => dist(odd, l)));
    if (farthest < ODD_MIN) continue;
    for (const omitted of others) {
      const alike = others.filter((l) => l !== omitted);
      const spread = Math.max(dist(alike[0], alike[1]), dist(alike[0], alike[2]), dist(alike[1], alike[2]));
      if (spread > ALIKE_MAX) continue;
      const tagged = alike.filter((l) => l !== 'en' && hasTags(t, l)).length;
      const confidence = farthest - spread + TAG_BONUS * tagged;
      // ties go to the first omitted language in display order, so the choice never depends on object order
      if (best === null || confidence > best.confidence + 1e-12) best = { thread: t, odd, alike, omitted, confidence };
    }
  }
  return best;
}

/** Every thread with one clearly odd form among the sheet languages, most confident first (ties by thread id). */
export function findCandidates(threads: readonly Thread[]): Candidate[] {
  return threads
    .map(candidateOf)
    .filter((c): c is Candidate => c !== null)
    .sort((a, b) => b.confidence - a.confidence || (a.thread.id < b.thread.id ? -1 : a.thread.id > b.thread.id ? 1 : 0));
}

const names = (langs: readonly LangCode[]) => {
  const n = langs.map((l) => language(l).name);
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}` : n[0];
};

/** The reason says only what the forms show; the sheet gives no etymology, so none is claimed. */
function toOddSet(c: Candidate): OddSet {
  const f = (l: LangCode) => c.thread.forms[l] as string;
  const order = SHEET_LANGS.filter((l) => l === c.odd || c.alike.includes(l));
  return {
    id: `sheet-${c.thread.id}`,
    gloss: c.thread.gloss,
    items: order.map((lang) => {
      // thread genders are validated per language (src/content/validate.ts), so English never has one
      const gender = c.thread.gender?.[lang];
      return { lang, form: f(lang), ...(gender ? { gender } : {}) };
    }),
    odd: c.odd,
    reason: `${names(c.alike)} use forms that look alike (${c.alike.map(f).join(', ')}). ${language(c.odd).name} ${f(c.odd)} looks like a different word.`,
    source: `Word sheet, found by spelling (roots not checked); check against Wiktionary: ${order.map(f).join(', ')}`,
    reviewed: false,
  };
}

/** The most confident candidates as unreviewed OddSets, at most MAX_SETS. */
export function buildOddSets(threads: readonly Thread[]): OddSet[] {
  return findCandidates(threads).slice(0, MAX_SETS).map(toOddSet);
}

const TAIL = '\n  ]\n}\n';
const GENERATED_START = ',\n    {\n      "id": "sheet-';

function formatSet(s: OddSet): string {
  const j = JSON.stringify;
  const items = s.items
    .map((i) => `        { "lang": ${j(i.lang)}, "form": ${j(i.form)}${i.gender ? `, "gender": ${j(i.gender)}` : ''} }`)
    .join(',\n');
  return [
    '    {',
    `      "id": ${j(s.id)},`,
    `      "gloss": ${j(s.gloss)},`,
    '      "items": [',
    items,
    '      ],',
    `      "odd": ${j(s.odd)},`,
    `      "reason": ${j(s.reason)},`,
    `      "source": ${j(s.source)},`,
    `      "reviewed": ${j(s.reviewed)}`,
    '    }',
  ].join('\n');
}

/**
 * drift.json text with `sets` after the existing odd sets. Sets from an earlier run (ids starting `sheet-`) are
 * replaced; every other byte of the file is kept as it is.
 */
export function mergeOddSets(text: string, sets: readonly OddSet[]): string {
  if (!text.includes('"oddSets"') || !text.endsWith(TAIL)) throw new Error('drift.json: expected an "oddSets" array closing the file');
  const generated = text.indexOf(GENERATED_START);
  const base = generated >= 0 ? text.slice(0, generated) : text.slice(0, text.length - TAIL.length);
  return base + sets.map((s) => `,\n${formatSet(s)}`).join('') + TAIL;
}

function loadThreads(dir: string): Thread[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Thread[]);
}

if (process.argv[1]?.endsWith('odd-sets.ts')) {
  const file = 'data/drift/drift.json';
  const sets = buildOddSets(loadThreads('data/threads'));
  if (sets.length < MIN_SETS) throw new Error(`only ${sets.length} odd sets found; the cut-off needs at least ${MIN_SETS}`);
  writeFileSync(file, mergeOddSets(readFileSync(file, 'utf8'), sets));
  console.log(`wrote ${sets.length} odd sets to ${file}`);
}
