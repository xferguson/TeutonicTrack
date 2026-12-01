import type { CardRecord } from '../contracts/cards';
import type { LangCode, Thread } from '../contracts/content';
import type { PlacementEvent } from '../contracts/round';
import { cardId } from '../srs/scheduler';
import type { Random, RuleExample } from './detective';

/** The part of a catalogue rule Forecast reads. */
export interface ForecastRule {
  id: string;
  title: string;
  why: string;
  counterExamples?: RuleExample[];
  /** The letters the rule changes, as the catalogue writes them (a regular expression source). */
  target?: { pattern: string };
}

export interface ForecastItem {
  lang: LangCode;
  /** The answer and its distractors, shuffled; all distinct ignoring case. */
  choices: string[];
  answer: string;
  /** The catalogue rules tagged on this form: what the hint reveals. */
  rules: ForecastRule[];
}

export interface ForecastRound {
  thread: Thread;
  /** One item per language, at most 3. */
  items: ForecastItem[];
}

export interface PickInput {
  threads: readonly Thread[];
  cards: ReadonlyMap<string, CardRecord>;
  active: readonly LangCode[];
  /** The rule the learner opened Forecast on. */
  rule: ForecastRule;
  /** The whole catalogue, to look up a form's tagged rules. */
  rules: readonly ForecastRule[];
}

/** The most languages one word is offered in. */
const MAX_LANGS = 3;
const CHOICES = 4;
/** Near-misses from a rule's counter-examples, so the rest of the choices stay ordinary words. */
const MAX_NEAR_MISSES = 2;

/** A shuffled copy (Fisher-Yates). */
function shuffled<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(random() * (i + 1)));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The languages a word can be offered in: switched on, has a form, and no card yet ("never seen"). */
export function unseenLangs(
  thread: Thread,
  cards: ReadonlyMap<string, CardRecord>,
  active: readonly LangCode[],
): LangCode[] {
  return active.filter((l) => l !== 'en' && thread.forms[l] !== undefined && !cards.has(cardId(thread.id, l)));
}

const tagged = (thread: Thread, lang: LangCode) => thread.rules?.[lang] ?? [];
const showsRule = (thread: Thread, lang: LangCode, rule: ForecastRule) => tagged(thread, lang).includes(rule.id);

/** The catalogue rules tagged on a form, in tag order; ids the catalogue doesn't know are dropped. */
function rulesOf(thread: Thread, lang: LangCode, rules: readonly ForecastRule[]): ForecastRule[] {
  const found = [...new Set(tagged(thread, lang))].map((id) => rules.find((r) => r.id === id));
  return found.filter((r): r is ForecastRule => r !== undefined);
}

/**
 * The question for one language: the word's form among 3 distractors.
 * Distractors are real forms: first up to 2 near-misses from the counter-examples of the rules shown,
 * then forms of other words in the same language. None repeats another or the answer, ignoring case.
 * Null when the data cannot make 4 distinct choices.
 */
export function buildItem(
  thread: Thread,
  lang: LangCode,
  threads: readonly Thread[],
  rules: readonly ForecastRule[],
  random: Random,
): ForecastItem | null {
  const answerForm = thread.forms[lang];
  if (answerForm === undefined) return null;
  const shown = rulesOf(thread, lang, rules);
  const near = shown.flatMap((r) => (r.counterExamples ?? []).filter((e) => e.lang === lang).map((e) => e.target));
  const others = threads.filter((t) => t.id !== thread.id).flatMap((t) => (t.forms[lang] === undefined ? [] : [t.forms[lang]]));

  const seen = new Set([answerForm.toLowerCase()]);
  const distractors: string[] = [];
  const take = (pool: readonly string[], limit: number) => {
    let taken = 0;
    for (const form of shuffled(pool, random)) {
      const key = form.toLowerCase();
      if (taken === limit || distractors.length === CHOICES - 1 || seen.has(key)) continue;
      seen.add(key);
      distractors.push(form);
      taken++;
    }
  };
  take(near, MAX_NEAR_MISSES);
  take(others, CHOICES);
  if (distractors.length < CHOICES - 1) return null;
  return { lang, answer: answerForm, choices: shuffled([answerForm, ...distractors], random), rules: shown };
}

/**
 * A never-seen word that shows the opened rule, with a question in up to 3 languages (those showing the rule first).
 * Null when there is no such word.
 */
export function pickRound({ threads, cards, active, rule, rules }: PickInput, random: Random): ForecastRound | null {
  for (const thread of shuffled(threads, random)) {
    const unseen = unseenLangs(thread, cards, active);
    const showing = unseen.filter((l) => showsRule(thread, l, rule));
    if (showing.length === 0) continue;
    const order = [...shuffled(showing, random), ...shuffled(unseen.filter((l) => !showing.includes(l)), random)];
    const items: ForecastItem[] = [];
    for (const lang of order) {
      if (items.length === MAX_LANGS) break;
      const item = buildItem(thread, lang, threads, rules, random);
      if (item) items.push(item);
    }
    if (items.some((i) => showing.includes(i.lang))) return { thread, items };
  }
  return null;
}

/** Why there is no round: no word shows the rule in the languages switched on, or all of them are already met. */
export function whyNoRound({ threads, cards, active, rule }: PickInput): 'no-words' | 'all-seen' {
  const showing = threads.flatMap((t) =>
    active.filter((l) => l !== 'en' && t.forms[l] !== undefined && showsRule(t, l, rule)).map((l) => cardId(t.id, l)),
  );
  return showing.length > 0 && showing.every((id) => cards.has(id)) ? 'all-seen' : 'no-words';
}

export interface Segment {
  text: string;
  hit: boolean;
}

/** The first match of a rule's changed letters in a form, or null (also for a missing or invalid pattern). */
function matchOf(form: string, rule: ForecastRule): [number, number] | null {
  if (!rule.target) return null;
  try {
    const m = new RegExp(rule.target.pattern, 'iu').exec(form);
    return m && m[0].length > 0 ? [m.index, m.index + m[0].length] : null;
  } catch {
    return null;
  }
}

/** The form split into plain and highlighted runs: the letters each rule changes (one match per rule). */
export function highlight(form: string, rules: readonly ForecastRule[]): Segment[] {
  const spans = rules.map((r) => matchOf(form, r)).filter((m): m is [number, number] => m !== null);
  spans.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [start, end] of spans) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  const out: Segment[] = [];
  let at = 0;
  for (const [start, end] of merged) {
    if (start > at) out.push({ text: form.slice(at, start), hit: false });
    out.push({ text: form.slice(start, end), hit: true });
    at = end;
  }
  if (at < form.length) out.push({ text: form.slice(at), hit: false });
  return out;
}

/** How a language was answered: right first time, right after the hint, or right after a wrong answer. */
export type Outcome = 'first' | 'hint' | 'miss';

export interface ItemState {
  /** Wrong choices made, in order. */
  wrong: string[];
  /** Set once the right form is chosen. */
  outcome?: Outcome;
}

export interface SessionState {
  hintUsed: boolean;
  items: Partial<Record<LangCode, ItemState>>;
}

export function newSession(_round: ForecastRound): SessionState {
  return { hintUsed: false, items: {} };
}

export function useHint(state: SessionState): SessionState {
  return { ...state, hintUsed: true };
}

/**
 * Apply one choice. The event is the placement the scheduler hears: first try Good, after the hint or a
 * wrong answer Hard, wrong Again. A repeated wrong choice, a choice not on offer or an answer after solving
 * changes nothing and gives no event.
 */
export function answer(
  state: SessionState,
  round: ForecastRound,
  lang: LangCode,
  choice: string,
): { state: SessionState; event: PlacementEvent | null } {
  const item = round.items.find((i) => i.lang === lang);
  const current = state.items[lang] ?? { wrong: [] };
  if (!item || !item.choices.includes(choice) || current.outcome || current.wrong.includes(choice)) {
    return { state, event: null };
  }
  const correct = choice === item.answer;
  const event: PlacementEvent = {
    threadId: round.thread.id,
    lang,
    result: correct ? 'correct' : 'wrong',
    priorMisses: current.wrong.length + (state.hintUsed ? 1 : 0),
  };
  const next: ItemState = correct
    ? { wrong: current.wrong, outcome: current.wrong.length > 0 ? 'miss' : state.hintUsed ? 'hint' : 'first' }
    : { wrong: [...current.wrong, choice] };
  return { state: { ...state, items: { ...state.items, [lang]: next } }, event };
}

/** The cards to judge "never seen" by: read only after the stored cards have loaded, so a known word is never mistaken for new. */
export async function loadSeen(
  load: () => Promise<void>,
  read: () => ReadonlyMap<string, CardRecord>,
): Promise<ReadonlyMap<string, CardRecord>> {
  await load();
  return read();
}

/** True once every language has been answered correctly. */
export function isComplete(state: SessionState, round: ForecastRound): boolean {
  return round.items.every((i) => state.items[i.lang]?.outcome !== undefined);
}
