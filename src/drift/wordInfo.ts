import type { Gender, LangCode } from '../contracts/content';
import { GENDER_INFO, GENDER_LANGS } from '../lang/genderColours';
import { language } from '../lang/languages';

/** What a Drift word card says when tapped: its language and, for a noun, its gender and what the colour means. */
export function describeWord(lang: LangCode, gender: Gender | undefined, tinted: boolean): string {
  const name = language(lang).name;
  if (GENDER_LANGS[lang] === undefined) return `${name}. ${name} nouns have no grammatical gender.`;
  if (gender === undefined) return `${name}. Only nouns have a gender, and this word is not one.`;
  const { name: g, mark } = GENDER_INFO[gender];
  return tinted
    ? `${name} noun, ${g} (${mark}): ${g} nouns are tinted this colour and marked ${mark}.`
    : `${name} noun, ${g} (${mark}): marked ${mark}. Tinting by gender is off in Settings.`;
}
