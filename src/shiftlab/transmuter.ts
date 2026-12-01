import type { LangCode } from '../contracts/content';
import { language } from '../lang/languages';
import type { LabRule, Random } from './detective';

/*
 * The Transmuter: given an English word and its cognate, pick the learned sound rules that turn one into the other.
 *
 * Pairs come from the catalogue's own examples, not from the data tagger: the tagger lives in scripts/data/rules and
 * reads the catalogue from disk, so the app cannot import it. `findChange` below applies the same matching rule as
 * the tagger's `matchRule` (patterns on folded forms, matches in the same syllable); a test checks the two agree on
 * every catalogue example, so they cannot drift apart unnoticed.
 */

export type Normalisation = 'case' | 'diacritics';
export interface Side {
  pattern: string;
  position: 'initial' | 'medial' | 'final' | 'any';
}
/** A catalogue rule with the patterns the Transmuter needs to find the changed letters. */
export interface TransmuterRule extends LabRule {
  normalise?: Normalisation[];
  en: Side;
  target: Side;
}
export interface Span {
  start: number;
  end: number;
}
/** Where a rule shows in a pair; spans index the NFC forms as written (not the folded forms). */
export interface Change {
  en: Span;
  target: Span;
}
/** One language's form of the English word, and the tiles that go with it. */
export interface Branch {
  lang: LangCode;
  target: string;
  /** Ids of the learned rules that explain the pair, in the order the rules were given. */
  answer: string[];
  /** The answer plus up to two distractors, shuffled; all distinct. */
  tiles: string[];
}
export interface TransmuterPuzzle {
  word: string;
  branches: Branch[];
}
export interface Segment {
  text: string;
  changed: boolean;
}
/** One rule applied to the pair: the letters it changes, marked in both forms. */
export interface Step {
  ruleId: string;
  from: string;
  to: string;
  en: Segment[];
  target: Segment[];
}
export type Gate = { open: true } | { open: false; reason: string };

/** Learned rules needed before the Transmuter opens. */
export const MIN_LEARNED = 2;
const MAX_BRANCHES = 3;
const MAX_DISTRACTORS = 2;

const VOWELS = new Set('aeiouyäöüåæøáéíóúýàèëïòôûâêî');

interface Folded {
  text: string;
  /** For each folded character, where it starts and ends in the NFC written form. */
  starts: number[];
  ends: number[];
}

function fold(word: string, normalise: readonly Normalisation[]): Folded {
  const written = word.normalize('NFC');
  const out: Folded = { text: '', starts: [], ends: [] };
  let i = 0;
  for (const ch of written) {
    let f = ch;
    if (normalise.includes('case')) f = f.toLowerCase();
    if (normalise.includes('diacritics')) f = f.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
    for (let k = 0; k < f.length; k++) {
      out.starts.push(i);
      out.ends.push(i + ch.length);
    }
    out.text += f;
    i += ch.length;
  }
  return out;
}

/** A y before a vowel is a consonant; anywhere else it is a vowel. */
function isVowelAt(word: string, i: number): boolean {
  const ch = word[i].toLowerCase();
  if (ch === 'y') return !(i + 1 < word.length && VOWELS.has(word[i + 1].toLowerCase()));
  return VOWELS.has(ch);
}

function vowelGroupsBefore(word: string, index: number): number {
  let groups = 0;
  let inVowel = false;
  for (let i = 0; i < index; i++) {
    const vowel = isVowelAt(word, i);
    if (vowel && !inVowel) groups++;
    inVowel = vowel;
  }
  return groups;
}

function inPosition(span: Span, length: number, position: Side['position']): boolean {
  switch (position) {
    case 'initial':
      return span.start === 0;
    case 'final':
      return span.end === length;
    case 'medial':
      return span.start > 0 && span.end < length;
    case 'any':
      return true;
  }
}

const regexCache = new Map<string, RegExp>();

function findSpans(word: string, side: Side): Span[] {
  let re = regexCache.get(side.pattern);
  if (!re) {
    re = new RegExp(side.pattern, 'gu');
    regexCache.set(side.pattern, re);
  }
  const spans: Span[] = [];
  for (const m of word.matchAll(re)) {
    const span = { start: m.index, end: m.index + m[0].length };
    if (span.end > span.start && inPosition(span, word.length, side.position)) spans.push(span);
  }
  return spans;
}

const toWritten = (f: Folded, s: Span): Span => ({ start: f.starts[s.start], end: f.ends[s.end - 1] });

/** Where (if anywhere) the rule shows in the pair. Ignores the rule's languages. */
export function findChange(rule: TransmuterRule, en: string, target: string): Change | null {
  const folds = rule.normalise ?? [];
  const e = fold(en, folds);
  const t = fold(target, folds);
  const enSpans = findSpans(e.text, rule.en);
  if (!enSpans.length) return null;
  const targetSpans = findSpans(t.text, rule.target);
  for (const enSpan of enSpans) {
    const groups = vowelGroupsBefore(e.text, enSpan.start);
    const targetSpan = targetSpans.find((s) => vowelGroupsBefore(t.text, s.start) === groups);
    if (targetSpan) return { en: toWritten(e, enSpan), target: toWritten(t, targetSpan) };
  }
  return null;
}

/** The rules (of those given) that apply in `lang` and show in the pair, in the order given. */
export function explainingRules(rules: readonly TransmuterRule[], lang: LangCode, en: string, target: string): TransmuterRule[] {
  return rules.filter((r) => r.languages.includes(lang) && findChange(r, en, target) !== null);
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

/** The branch for one pair, or null when no learned rule explains it or nothing is left to tell it apart from. */
function buildBranch(learned: readonly TransmuterRule[], lang: LangCode, en: string, target: string, random: Random): Branch | null {
  const answer = explainingRules(learned, lang, en, target);
  if (answer.length === 0) return null;
  const others = learned.filter((r) => !answer.includes(r));
  const sameLang = shuffled(others.filter((r) => r.languages.includes(lang)), random);
  const otherLang = shuffled(others.filter((r) => !r.languages.includes(lang)), random);
  const distractors = [...sameLang, ...otherLang].slice(0, MAX_DISTRACTORS);
  if (distractors.length === 0) return null;
  return {
    lang,
    target,
    answer: answer.map((r) => r.id),
    tiles: shuffled([...answer, ...distractors], random).map((r) => r.id),
  };
}

/**
 * One English word and, for each of up to three languages that have a cognate a learned rule explains, the tiles to pick.
 * Pairs come only from the learned rules' own catalogue examples, in languages the learner has switched on and the rule lists.
 * Null if no such word exists.
 */
export function buildTransmuter(learned: readonly TransmuterRule[], active: readonly LangCode[], random: Random): TransmuterPuzzle | null {
  // word -> language -> distinct targets
  const pool = new Map<string, Map<LangCode, string[]>>();
  for (const rule of learned) {
    for (const e of rule.examples) {
      if (!rule.languages.includes(e.lang) || !active.includes(e.lang) || !findChange(rule, e.en, e.target)) continue;
      const byLang = pool.get(e.en) ?? new Map<LangCode, string[]>();
      const targets = byLang.get(e.lang) ?? [];
      if (!targets.includes(e.target)) targets.push(e.target);
      byLang.set(e.lang, targets);
      pool.set(e.en, byLang);
    }
  }
  for (const word of shuffled([...pool.keys()], random)) {
    const branches: Branch[] = [];
    for (const [lang, targets] of shuffled([...pool.get(word)!], random)) {
      for (const target of shuffled(targets, random)) {
        const branch = buildBranch(learned, lang, word, target, random);
        if (branch) {
          branches.push(branch);
          break;
        }
      }
      if (branches.length === MAX_BRANCHES) break;
    }
    if (branches.length > 0) return { word, branches };
  }
  return null;
}

function segments(word: string, span: Span): Segment[] {
  const written = word.normalize('NFC');
  const parts: Segment[] = [
    { text: written.slice(0, span.start), changed: false },
    { text: written.slice(span.start, span.end), changed: true },
    { text: written.slice(span.end), changed: false },
  ];
  return parts.filter((p) => p.text !== '');
}

/** One step per requested rule that shows in the pair, in the order asked, with the changed letters marked. */
export function buildSteps(rules: readonly TransmuterRule[], en: string, target: string, ids: readonly string[]): Step[] {
  const steps: Step[] = [];
  for (const id of ids) {
    const rule = rules.find((r) => r.id === id);
    const change = rule && findChange(rule, en, target);
    if (!rule || !change) continue;
    const enParts = segments(en, change.en);
    const targetParts = segments(target, change.target);
    steps.push({
      ruleId: id,
      from: enParts.find((p) => p.changed)!.text,
      to: targetParts.find((p) => p.changed)!.text,
      en: enParts,
      target: targetParts,
    });
  }
  return steps;
}

/** True when the chosen tiles are exactly the answer; the order is not graded. */
export function isRight(branch: Branch, selected: readonly string[]): boolean {
  const chosen = new Set(selected);
  return chosen.size === branch.answer.length && branch.answer.every((id) => chosen.has(id));
}

function listNames(langs: readonly LangCode[]): string {
  const names = langs.map((l) => language(l).name);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
}

/** Whether the Transmuter can open for these learned rules, and if not, why in words. */
export function transmuterGate(learned: readonly TransmuterRule[], active: readonly LangCode[]): Gate {
  if (learned.length < MIN_LEARNED) {
    return { open: false, reason: `Learn ${MIN_LEARNED} rules in the Detective to open the Transmuter. You have learned ${learned.length}.` };
  }
  const langs = [...new Set(learned.flatMap((r) => r.languages))];
  if (!langs.some((l) => active.includes(l))) {
    return { open: false, reason: `Switch on ${listNames(langs)} in Settings to play the Transmuter.` };
  }
  // Whether a puzzle exists does not depend on chance, only which one is picked.
  if (!buildTransmuter(learned, active, () => 0)) return { open: false, reason: 'No puzzle for your learned rules yet.' };
  return { open: true };
}
