import type { LangCode } from '../contracts/content';

export interface RuleExample {
  lang: LangCode;
  en: string;
  target: string;
}

/** The part of a catalogue rule the Detective needs. */
export interface DetectiveRule {
  id: string;
  languages: LangCode[];
  examples: RuleExample[];
  counterExamples?: RuleExample[];
}

/** A catalogue rule as the lab screen shows it. */
export interface LabRule extends DetectiveRule {
  title: string;
  why: string;
}

export interface DetectivePuzzle {
  ruleId: string;
  lang: LangCode;
  /** The pairs shown first. */
  pairs: { en: string; target: string }[];
  /** The English word whose target form is asked for. */
  prompt: string;
  /** The answer and its distractors, shuffled; all distinct. */
  choices: string[];
  answer: string;
}

export type Random = () => number;

/** Examples needed in one language: the pairs shown (at least 3) plus the held-back one. */
const MIN_EXAMPLES = 4;
const CHOICES = 4;

const examplesIn = (rule: DetectiveRule, lang: LangCode) =>
  rule.languages.includes(lang) ? rule.examples.filter((e) => e.lang === lang) : [];

/** The rule's languages that have enough examples for a puzzle; the others are skipped. */
export function eligibleLangs(rule: DetectiveRule, active?: readonly LangCode[]): LangCode[] {
  return rule.languages.filter(
    (lang) => (!active || active.includes(lang)) && examplesIn(rule, lang).length >= MIN_EXAMPLES,
  );
}

/** A shuffled copy (Fisher-Yates). */
function shuffled<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * One puzzle for a rule in one language, or null if the data can't make a well-formed one.
 * Shows 3 or 4 pairs, then asks for the form of a held-back example from 4 distinct choices.
 * Distractors come from the counter-examples first, then from other examples of the language
 * (unshown ones before shown ones), and are never a case-insensitive copy of the answer.
 */
export function buildPuzzle(rule: DetectiveRule, lang: LangCode, random: Random): DetectivePuzzle | null {
  const pool = shuffled(examplesIn(rule, lang), random);
  if (pool.length < MIN_EXAMPLES) return null;
  const [held, ...rest] = pool;
  const shownCount = Math.min(3 + Math.floor(random() * 2), rest.length);
  const shown = rest.slice(0, shownCount);
  const unshown = rest.slice(shownCount);
  const counters = (rule.counterExamples ?? []).filter((e) => e.lang === lang);

  const seen = new Set([held.target.toLowerCase()]);
  const distractors: string[] = [];
  for (const tier of [counters, unshown, shown]) {
    for (const e of shuffled(tier, random)) {
      const key = e.target.toLowerCase();
      if (seen.has(key) || distractors.length === CHOICES - 1) continue;
      seen.add(key);
      distractors.push(e.target);
    }
  }
  if (distractors.length < CHOICES - 1) return null;

  return {
    ruleId: rule.id,
    lang,
    pairs: shown.map((e) => ({ en: e.en, target: e.target })),
    prompt: held.en,
    choices: shuffled([held.target, ...distractors], random),
    answer: held.target,
  };
}

/** A puzzle in a random eligible language, skipping any language that can't make one. */
export function pickPuzzle(rule: DetectiveRule, random: Random, active?: readonly LangCode[]): DetectivePuzzle | null {
  for (const lang of shuffled(eligibleLangs(rule, active), random)) {
    const puzzle = buildPuzzle(rule, lang, random);
    if (puzzle) return puzzle;
  }
  return null;
}
