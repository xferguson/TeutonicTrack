import type { LangCode } from './language';

export const TIERS = ['function', 'core', 'drift', 'compound', 'affix'] as const;
export type Tier = (typeof TIERS)[number];

/** One language's form of a thread. */
export interface Form {
  text: string;
  /** Ids of sound rules this form shows, e.g. "t-z". Highlighted when the tile lands. */
  rules?: string[];
  /** True when this form is not a cognate of the others (Swedish "och"). */
  divergent?: boolean;
}

/** One meaning, its form in every language, and annotations. */
export interface Thread {
  id: string;
  tier: Tier;
  /** English meaning used as a label (the English form is forms.en). */
  gloss: string;
  forms: Partial<Record<LangCode, Form>> & { en: Form };
  /** Our own wording of the history shown on the optional "Why?" card. */
  why?: string;
  /** Journey node ids this thread belongs to. */
  nodes?: string[];
}
