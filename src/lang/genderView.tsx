import './gender.css';
import { useEffect } from 'preact/hooks';
import type { Gender, LangCode, Thread } from '../contracts/content';
import { GENDER_INFO, GENDER_LANGS, genderOf, WASH } from './genderColours';
import { genderTint, loadGenderTint } from './genderTint';

/** What a word's element needs to show its gender: spread `attrs` on it and render `mark` beside it. */
export interface GenderTile {
  attrs: { class?: string; style?: Record<string, string>; 'aria-describedby'?: string };
  /** The letter and its spoken name together, for placing beside the word (outside a control). */
  mark: preact.JSX.Element | null;
  /** Just the letter, hidden from assistive technology: safe inside a button without changing its name. */
  letter: preact.JSX.Element | null;
  /** Just the spoken name, hidden from view; render it outside the control it describes. */
  description: preact.JSX.Element | null;
}

const NONE: GenderTile = { attrs: {}, mark: null, letter: null, description: null };

/** Load the stored tint choice once for a screen that shows gendered tiles. */
export function useGenderTintLoaded(): void {
  useEffect(() => void loadGenderTint(), []);
}

/** `useGenderTile` without the hook, for tiles rendered in a list. Call `useGenderTintLoaded` once in the screen. */
export function genderTile(thread: Thread, lang: LangCode, idBase: string): GenderTile {
  const g = genderOf(thread, lang);
  if (!g) return NONE;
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
    letter: (
      <span class="gender-mark" data-gender={g.gender} aria-hidden="true">
        {g.mark}
      </span>
    ),
    description: (
      <span id={id} hidden>
        {g.name}
      </span>
    ),
  };
}

/**
 * Props for a tile showing `thread`'s word in `lang`. `idBase` makes the ids of the mark unique on the page.
 * No gender (English, Afrikaans, verbs, the sample, or data not loaded yet) gives no attributes and no mark.
 * With the tint off the mark and its name stay, so the gender is still there to read.
 * The element's own accessible name is untouched: the gender name is its description.
 */
export function useGenderTile(thread: Thread, lang: LangCode, idBase: string): GenderTile {
  useGenderTintLoaded();
  return genderTile(thread, lang, idBase);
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
