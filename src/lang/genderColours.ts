import type { Gender, LangCode, Thread } from '../contracts/content';
import { language } from './languages.ts';

/**
 * Grammatical gender as the learner sees it: a tint, a one-letter mark and a spoken name.
 * The single place the gender colours are chosen (language inks are in `theme/pigments.ts`).
 * Tuned so every gender stays at least 12 apart (CIE76) from every other gender and from every language ink,
 * for normal vision, protanopia, deuteranopia and tritanopia, and 3:1 against the paper (see genderColours.test.ts).
 * Colour is never the only cue: the mark and the name carry the gender too.
 */
export interface GenderInfo {
  /** The text mark on the tile. */
  mark: string;
  /** What assistive technology says. */
  name: string;
  /** `#rrggbb` on cream paper. */
  light: string;
  /** `#rrggbb` on candle-lit vellum. */
  dark: string;
}

export const GENDER_INFO: Record<Gender, GenderInfo> = {
  m: { mark: 'm', name: 'masculine', light: '#0a95b8', dark: '#e3f98b' },
  f: { mark: 'f', name: 'feminine', light: '#df0c4b', dark: '#cc66b8' },
  n: { mark: 'n', name: 'neuter', light: '#600cdf', dark: '#743df5' },
  c: { mark: 'c', name: 'common', light: '#821777', dark: '#f5e23d' },
  pl: { mark: 'pl', name: 'plural', light: '#df0cdf', dark: '#f53df5' },
};

/**
 * The genders each language can have. English and Afrikaans have no grammatical gender on nouns, so they are absent.
 * Used to validate content and to decide which tiles are tinted.
 */
export const GENDER_LANGS: Partial<Record<LangCode, readonly Gender[]>> = {
  de: ['m', 'f', 'n', 'pl'],
  is: ['m', 'f', 'n', 'pl'],
  nl: ['c', 'n', 'pl'],
  sv: ['c', 'n', 'pl'],
  nb: ['c', 'n', 'pl'],
  da: ['c', 'n', 'pl'],
};

/** Why `value` cannot be the gender of a noun in `lang`, or null when it can. Shared by every content validator. */
export function genderProblem(lang: LangCode, value: unknown): string | null {
  const allowed = GENDER_LANGS[lang];
  if (allowed === undefined) return `${language(lang).name} has no grammatical gender`;
  if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value))
    return `${JSON.stringify(value)} is not one of ${allowed.join(', ')}`;
  return null;
}

/** The gender of a thread's form in a language, or null when it has none to show (untinted). */
export function genderOf(thread: Thread, lang: LangCode): (GenderInfo & { gender: Gender }) | null {
  if (GENDER_LANGS[lang] === undefined) return null;
  const gender = thread.gender?.[lang];
  return gender === undefined ? null : { gender, ...GENDER_INFO[gender] };
}

/** Colours the learner chose in Settings, by gender; a gender left out keeps its tuned default. */
export type GenderColours = Partial<Record<Gender, string>>;

const HEX = /^#[0-9a-f]{6}$/i;

/** The inks a gender is drawn in: the learner's own colour in both themes if they chose one, else the defaults. */
export function genderInks(gender: Gender, own: GenderColours): { light: string; dark: string } {
  const chosen = own[gender];
  return chosen ? { light: chosen, dark: chosen } : { light: GENDER_INFO[gender].light, dark: GENDER_INFO[gender].dark };
}

/** A stored GenderColours with the unusable entries dropped; null when it is not an object at all. */
export function cleanGenderColours(raw: unknown): GenderColours | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const out: GenderColours = {};
  for (const [key, value] of Object.entries(raw)) {
    if (key in GENDER_INFO && typeof value === 'string' && HEX.test(value)) out[key as Gender] = value.toLowerCase();
  }
  return out;
}

/** How much of the gender ink a tinted tile's background takes. */
export const WASH = 0.22;

/** `ink` laid over `base` at `amount` (0 to 1), as `#rrggbb`; what the wash on a tile looks like. */
export function mixOver(ink: string, base: string, amount: number = WASH): string {
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [a, b] = [rgb(ink), rgb(base)];
  return `#${a.map((c, i) => Math.round(c * amount + b[i]! * (1 - amount)).toString(16).padStart(2, '0')).join('')}`;
}
