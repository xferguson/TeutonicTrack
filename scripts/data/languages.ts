/** The eight languages of the Loom. One source of truth for codes, names and gender systems. */
export const LANGUAGES = {
  en: { name: 'English', genders: 'none' },
  de: { name: 'German', genders: 'mfn' },
  nl: { name: 'Dutch', genders: 'cn' },
  af: { name: 'Afrikaans', genders: 'none' },
  sv: { name: 'Swedish', genders: 'cn' },
  nb: { name: 'Norwegian', genders: 'cn' },
  da: { name: 'Danish', genders: 'cn' },
  is: { name: 'Icelandic', genders: 'mfn' },
} as const;

export type LanguageCode = keyof typeof LANGUAGES;
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as LanguageCode[];

/** Languages whose columns come from the user's sheet, in sheet order. */
export const SHEET_LANGUAGES: LanguageCode[] = ['sv', 'da', 'nl', 'de'];
/** Languages drafted by us to complete the sheet, in `loom-nouns-added.csv` order. */
export const ADDED_LANGUAGES: LanguageCode[] = ['af', 'nb', 'is'];
