/** The one source of truth for language codes and speech tags. Colours live in src/theme. */
export const LANG_CODES = ['en', 'de', 'nl', 'af', 'sv', 'nb', 'da', 'is'] as const;
export type LangCode = (typeof LANG_CODES)[number];

/** Display order around the Loom, English first. */
export const LANG_NAMES: Record<LangCode, string> = {
  en: 'English',
  de: 'German',
  nl: 'Dutch',
  af: 'Afrikaans',
  sv: 'Swedish',
  nb: 'Norwegian Bokmål',
  da: 'Danish',
  is: 'Icelandic',
};

/** Two-letter badge shown on corners and tiles. */
export const LANG_BADGES: Record<LangCode, string> = {
  en: 'EN', de: 'DE', nl: 'NL', af: 'AF', sv: 'SV', nb: 'NB', da: 'DA', is: 'IS',
};

/** BCP-47 tags for the Web Speech API, with acceptable fallbacks (e.g. nb → no, nn). */
export const SPEECH_TAGS: Record<LangCode, readonly string[]> = {
  en: ['en-GB', 'en-US', 'en'],
  de: ['de-DE', 'de'],
  nl: ['nl-NL', 'nl'],
  af: ['af-ZA', 'af'],
  sv: ['sv-SE', 'sv'],
  nb: ['nb-NO', 'no-NO', 'no', 'nn-NO'],
  da: ['da-DK', 'da'],
  is: ['is-IS', 'is'],
};

export const isLangCode = (x: unknown): x is LangCode =>
  typeof x === 'string' && (LANG_CODES as readonly string[]).includes(x);
