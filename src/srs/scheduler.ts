import { createEmptyCard, fsrs, Rating, type Card, type Grade, type State } from 'ts-fsrs';
import type { CardRating, CardRecord } from '../contracts/cards';
import type { LangCode } from '../contracts/content';
import type { PlacementEvent } from '../contracts/round';
import { showHint } from '../loom/hints';
import { LANGUAGES } from '../lang/languages';

const scheduler = fsrs();
const LANG_CODES = new Set<string>(LANGUAGES.map((l) => l.code));

export const cardId = (threadId: string, lang: LangCode) => `${threadId}:${lang}`;

/** First try is Good, correct after a hint was shown (HINT_AFTER_MISSES misses) is Hard, wrong is Again. */
export function ratingFor(event: PlacementEvent): CardRating {
  if (event.result === 'wrong') return 'again';
  return showHint(event.priorMisses) ? 'hard' : 'good';
}

const FSRS_RATING: Record<CardRating, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
};

const iso = (d: Date) => d.toISOString();

function toRecord(id: string, threadId: string, lang: LangCode, c: Card): CardRecord {
  return {
    id,
    threadId,
    lang,
    due: iso(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduled_days: c.scheduled_days,
    learning_steps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    last_review: c.last_review ? iso(c.last_review) : null,
  };
}

function toCard(r: CardRecord): Card {
  return {
    due: new Date(r.due),
    stability: r.stability,
    difficulty: r.difficulty,
    scheduled_days: r.scheduled_days,
    learning_steps: r.learning_steps,
    reps: r.reps,
    lapses: r.lapses,
    state: r.state as State,
    last_review: r.last_review ? new Date(r.last_review) : undefined,
  };
}

export function newCard(threadId: string, lang: LangCode, now: Date): CardRecord {
  return toRecord(cardId(threadId, lang), threadId, lang, createEmptyCard(now));
}

/** Apply one placement result to a card (creating it if absent). Pure; the clock is injected. */
export function review(prev: CardRecord | undefined, event: PlacementEvent, now: Date): CardRecord {
  const base = prev ?? newCard(event.threadId, event.lang, now);
  const next = scheduler.next(toCard(base), now, FSRS_RATING[ratingFor(event)]).card;
  return toRecord(base.id, base.threadId, base.lang, next);
}

const isDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validate a stored card; null if it isn't a usable card. */
export function parseCard(raw: unknown): CardRecord | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.threadId !== 'string' || r.threadId === '') return null;
  if (typeof r.lang !== 'string' || !LANG_CODES.has(r.lang)) return null;
  const lang = r.lang as LangCode;
  if (r.id !== cardId(r.threadId, lang)) return null;
  if (!isDate(r.due)) return null;
  if (!(r.last_review === null || isDate(r.last_review))) return null;
  const nums = [r.stability, r.difficulty, r.scheduled_days, r.learning_steps, r.reps, r.lapses];
  if (!nums.every(isNum)) return null;
  if (!Number.isInteger(r.state) || (r.state as number) < 0 || (r.state as number) > 3) return null;
  return {
    id: r.id,
    threadId: r.threadId,
    lang,
    due: r.due,
    stability: r.stability as number,
    difficulty: r.difficulty as number,
    scheduled_days: r.scheduled_days as number,
    learning_steps: r.learning_steps as number,
    reps: r.reps as number,
    lapses: r.lapses as number,
    state: r.state as number,
    last_review: r.last_review as string | null,
  };
}
