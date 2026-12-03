import type { Gender, LangCode } from '../contracts/content';
import { genderStyle, genderTileFor } from '../lang/genderView';
import { genderTint } from '../lang/genderTint';
import { language } from '../lang/languages';
import { describeWord } from './wordInfo';

export interface Word {
  lang: LangCode;
  form: string;
  gender?: Gender;
}

/** The parts of a word every Drift tile shows: its language's name above, the form in its ink, and the gender letter. */
export function WordFace({ lang, form, letter }: Word & { letter: preact.JSX.Element | null }) {
  return (
    <>
      <span class="word-lang">{language(lang).name}</span>
      <span class="word-line">
        <span class={`drift-form lang-${lang}`} lang={lang}>
          {form}
        </span>
        {letter}
      </span>
    </>
  );
}

interface CardProps {
  word: Word;
  idBase: string;
  /** Whether this card's details are the ones shown. */
  open: boolean;
  /** Id of the element that shows the details. */
  infoId: string;
  onToggle: () => void;
}

/** A word in Drift that says, when tapped, which language it is in and what its gender and colour mean. */
export function WordCard({ word, idBase, open, infoId, onToggle }: CardProps) {
  const g = genderTileFor(word.lang, word.gender, idBase);
  return (
    <div class="word-card" data-lang={word.lang}>
      <button
        type="button"
        class={`word-face${g.attrs.class ? ` ${g.attrs.class}` : ''}`}
        style={g.attrs.style}
        aria-expanded={open}
        aria-controls={infoId}
        aria-describedby={g.attrs['aria-describedby']}
        onClick={onToggle}
      >
        <WordFace {...word} letter={g.letter} />
      </button>
      {g.description}
    </div>
  );
}

/** The details of the tapped word, with a swatch of its gender colour when it is tinted. */
export function WordInfo({ word, id }: { word: Word; id: string }) {
  const tinted = genderTint.value;
  return (
    <p id={id} class="word-info">
      {word.gender && tinted && <span class="word-swatch gendered" style={genderStyle(word.gender)} aria-hidden="true" />}
      {describeWord(word.lang, word.gender, tinted)}
    </p>
  );
}
