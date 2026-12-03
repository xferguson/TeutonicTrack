import type { LangCode } from '../contracts/content';

export interface LanguageInfo {
  code: LangCode;
  /** English name shown in the UI. */
  name: string;
  /** BCP-47 tag used for speech. */
  bcp47: string;
}

/** Single source of truth for language metadata, in display order. */
export const LANGUAGES: readonly LanguageInfo[] = [
  { code: 'en', name: 'English', bcp47: 'en-GB' },
  { code: 'de', name: 'German', bcp47: 'de-DE' },
  { code: 'nl', name: 'Dutch', bcp47: 'nl-NL' },
  { code: 'af', name: 'Afrikaans', bcp47: 'af-ZA' },
  { code: 'sv', name: 'Swedish', bcp47: 'sv-SE' },
  { code: 'nb', name: 'Norwegian Bokmål', bcp47: 'nb-NO' },
  { code: 'da', name: 'Danish', bcp47: 'da-DK' },
  { code: 'is', name: 'Icelandic', bcp47: 'is-IS' },
];

const byCode = new Map(LANGUAGES.map((l) => [l.code, l]));

export function language(code: LangCode): LanguageInfo {
  return byCode.get(code)!;
}
