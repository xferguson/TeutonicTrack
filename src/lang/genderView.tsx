import './gender.css';
import { useEffect } from 'preact/hooks';
import type { Gender, LangCode, Thread } from '../contracts/content';
import { GENDER_INFO, GENDER_LANGS, genderOf, WASH } from './genderColours';
import { genderTint, loadGenderTint } from './genderTint';

/** What a word's element needs to show its gender: spread `attrs` on it and render `mark` beside it. */
export interface GenderTile {
  attrs: { class?: string; style?: Record<string, string>; 'aria-describedby'?: string };
  mark: preact.JSX.Element | null;
}

/**
 * Props for a tile showing `thread`'s word in `lang`. `idBase` makes the ids of the mark unique on the page.
 * No gender (English, Afrikaans, verbs, the sample, or data not loaded yet) gives no attributes and no mark.
 * With the tint off the mark and its name stay, so the gender is still there to read.
 * The element's own accessible name is untouched: the gender name is its description.
 */
export function useGenderTile(thread: Thread, lang: LangCode, idBase: string): GenderTile {
  useEffect(() => void loadGenderTint(), []);
  const g = genderOf(thread, lang);
  if (!g) return { attrs: {}, mark: null };
  const id = `gender-${idBase}`;
  const tinted = genderTint.value;
  return {
    attrs: {
      'aria-describedby': id,
      ...(tinted ? { class: 'gendered', style: { '--g-light': g.light, '--g-dark': g.dark, '--g-wash': `${WASH * 100}%` } } : {}),
    },
    mark: (
      <span class="gender-mark" data-gender={g.gender}>
        <span aria-hidden="true">{g.mark}</span>
        <span id={id} class="gender-sr">
          {g.name}
        </span>
      </span>
    ),
  };
}

/** A short key to the marks and colours of the languages being played. */
export function GenderLegend({ langs }: { langs: LangCode[] }) {
  const genders = [...new Set(langs.flatMap((l) => GENDER_LANGS[l] ?? []))] as Gender[];
  if (genders.length === 0) return null;
  const tinted = genderTint.value;
  return (
    <p class="gender-legend muted">
      {genders.map((g) => (
        <span
          class={`gender-key${tinted ? ' gendered' : ''}`}
          style={{ '--g-light': GENDER_INFO[g].light, '--g-dark': GENDER_INFO[g].dark, '--g-wash': `${WASH * 100}%` }}
        >
          <b aria-hidden="true">{GENDER_INFO[g].mark}</b> {GENDER_INFO[g].name}
        </span>
      ))}
    </p>
  );
}
