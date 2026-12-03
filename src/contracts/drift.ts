import type { Gender, LangCode } from './content';

/** One side of a drift pair: the form and what it means today. */
export interface DriftForm {
  form: string;
  meaning: string;
  /** The noun's grammatical gender; absent for English, verbs and adjectives. */
  gender?: Gender;
}

/**
 * A cognate pair whose meanings have separated.
 * The question is "what does the foreign form mean today?"; the answer is `foreign.meaning`,
 * and `choices` (three meanings) must include it exactly once.
 */
export interface DriftPair {
  id: string;
  /** The non-English language of the foreign form. */
  lang: Exclude<LangCode, 'en'>;
  english: DriftForm;
  foreign: DriftForm;
  /** Shared ancestor as written in Wiktionary, e.g. "Proto-Germanic *deuzą". */
  ancestor: string;
  choices: string[];
  /** One or two sentences, in our own words. */
  history: string;
  /** The Wiktionary entry the entry should be checked against. */
  source: string;
  /** False until a person has checked the entry. */
  reviewed: boolean;
}

export interface OddItem {
  lang: LangCode;
  form: string;
  /** The noun's grammatical gender, when its language has one and the word sheet gives it. */
  gender?: Gender;
}

/** Four forms for one meaning; one has drifted or comes from another root. */
export interface OddSet {
  id: string;
  /** The shared meaning, in English. */
  gloss: string;
  items: OddItem[];
  /** The language of the odd item (each language appears once in a set). */
  odd: LangCode;
  /** Why that one is the odd one out, in our own words. */
  reason: string;
  source: string;
  reviewed: boolean;
}

export interface DriftData {
  pairs: DriftPair[];
  oddSets: OddSet[];
}
