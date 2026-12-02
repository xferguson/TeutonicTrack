/** ISO-style codes for every language TeutonicTrack knows. English is always the anchor. */
export type LangCode = 'en' | 'de' | 'nl' | 'af' | 'sv' | 'nb' | 'da' | 'is';

/** Grammatical gender of a noun: masculine, feminine, neuter, common (Dutch and Scandinavian de/en), or plural-only. */
export type Gender = 'm' | 'f' | 'n' | 'c' | 'pl';

/** Bodmer's priority tiers for introducing threads. */
export type ThreadTier = 'function' | 'core' | 'drift' | 'compound' | 'affix';

/**
 * A "thread": one meaning, with its form in each language.
 * `forms.en` is required; other languages may be missing while content grows.
 */
export interface Thread {
  id: string;
  tier: ThreadTier;
  /** Short English gloss of the meaning (may differ from forms.en for drift threads). */
  gloss: string;
  forms: Partial<Record<LangCode, string>> & { en: string };
  /** Sound-correspondence rule ids each form shows, e.g. { de: ['t-z'] }. */
  rules?: Partial<Record<LangCode, string[]>>;
  /** Gender of the noun in each language that has one; absent for words that are not nouns and for the sample. */
  gender?: Partial<Record<LangCode, Gender>>;
  /** Optional short "why" note in our own words. */
  why?: string;
}

/** Where threads come from (sample data now, pipeline data later). */
export interface ContentSource {
  loadThreads(): Promise<Thread[]>;
}
