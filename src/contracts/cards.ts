import type { LangCode } from './content';

/** FSRS rating names used by scheduling (mapped to ts-fsrs ratings inside src/srs). */
export type CardRating = 'again' | 'hard' | 'good';

/**
 * One spaced-repetition card per thread × language, as stored.
 * Dates are ISO strings so the record survives JSON backups.
 */
export interface CardRecord {
  /** `${threadId}:${lang}` */
  id: string;
  threadId: string;
  lang: LangCode;
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  learning_steps: number;
  reps: number;
  lapses: number;
  /** ts-fsrs State: 0 New, 1 Learning, 2 Review, 3 Relearning. */
  state: number;
  last_review: string | null;
}
