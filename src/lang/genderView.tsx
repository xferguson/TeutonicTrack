import './gender.css';
import { useEffect } from 'preact/hooks';
import type { Gender, LangCode, Thread } from '../contracts/content';
import { genderColours } from '../settings/store';
import { GENDER_INFO, GENDER_LANGS, genderInks, WASH } from './genderColours';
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

/** The custom properties gender.css reads to tint an element, in the learner's colours. */
export function genderStyle(gender: Gender): Record<string, string> {
  const { light, dark } = genderInks(gender, genderColours.value);
  return { '--g-light': light, '--g-dark': dark, '--g-wash': `${WASH * 100}%` };
}

/** `useGenderTile` without the hook, for tiles rendered in a list. Call `useGenderTintLoaded` once in the screen. */
export function genderTile(thread: Thread, lang: LangCode, idBase: string): GenderTile {
  return genderTileFor(lang, thread.gender?.[lang], idBase);
}

/** A tile for a word whose gender is known directly (Drift data), rather than through a thread. */
export function genderTileFor(lang: LangCode, gender: Gender | undefined, idBase: string): GenderTile {
  if (gender === undefined || GENDER_LANGS[lang] === undefined) return NONE;
  const g = { gender, ...GENDER_INFO[gender] };
  const id = `gender-${idBase}`;
  const tinted = genderTint.value;
  return {
    attrs: {
      'aria-describedby': id,
      ...(tinted ? { class: 'gendered', style: genderStyle(gender) } : {}),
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
        <span class={`gender-key${tinted ? ' gendered' : ''}`} data-gender={g} style={genderStyle(g)}>
          <b aria-hidden="true">{GENDER_INFO[g].mark}</b> {GENDER_INFO[g].name}
        </span>
      ))}
    </p>
  );
}
