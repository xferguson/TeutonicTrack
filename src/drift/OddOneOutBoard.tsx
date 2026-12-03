import './odd-one-out.css';
import { Fragment } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useVoiceAvailability } from '../audio/useVoiceAvailability';
import type { LangCode } from '../contracts/content';
import type { DriftData, OddSet } from '../contracts/drift';
import type { Speaker } from '../contracts/speaker';
import { genderTileFor, GenderLegend, useGenderTintLoaded } from '../lang/genderView';
import { language } from '../lang/languages';
import { soundOn } from '../settings/store';
import { isOdd, nextSet, optionLabel, shuffleItems } from './oddOneOut';
import { oddStore } from './oddStore';
import { useRevealIntoView } from './useRevealIntoView';
import { WordFace } from './WordCard';

interface Props {
  data: DriftData;
  active: readonly LangCode[];
  speaker: Speaker;
}

const langNames = (codes: readonly LangCode[]) => codes.map((c) => language(c).name).join(', ');

/** The "Odd one out" mode of the Drift screen. */
export function OddOneOutMode({ data, active, speaker }: Props) {
  const { loaded, loadError, saveError } = oddStore;
  useEffect(() => void oddStore.load(), []);
  if (!loaded.value) return <p class="muted">Loading…</p>;
  return (
    <div class="drift-odd">
      {loadError.value && (
        <p role="alert">Your saved odd-one-out progress could not be read, so new answers will not be saved: {loadError.value}</p>
      )}
      {saveError.value && <p role="alert">Could not save your odd-one-out progress. It will be lost when you close the app.</p>}
      <Sets sets={data.oddSets} active={active} speaker={speaker} />
    </div>
  );
}

function Sets({ sets, active, speaker }: { sets: readonly OddSet[]; active: readonly LangCode[]; speaker: Speaker }) {
  const [set, setSet] = useState<OddSet | null>(() => nextSet(sets, active, oddStore.progress.value, Math.random));
  if (!set) {
    const have = [...new Set(sets.flatMap((s) => s.items.map((i) => i.lang)))].filter((l) => l !== 'en');
    return (
      <p class="muted">
        No sets in the languages you have turned on. There are sets in {langNames(have)}: turn on at least one of them in
        Settings.
      </p>
    );
  }
  return (
    <Round
      key={set.id}
      set={set}
      speaker={speaker}
      onNext={() => setSet(nextSet(sets, active, oddStore.progress.value, Math.random, set.id))}
    />
  );
}

function Round({ set, speaker, onNext }: { set: OddSet; speaker: Speaker; onNext: () => void }) {
  const [items] = useState(() => shuffleItems(set, Math.random));
  const [answer, setAnswer] = useState<LangCode | null>(null);
  const hasVoice = useVoiceAvailability();
  const revealRef = useRevealIntoView<HTMLDivElement>(answer !== null);
  useGenderTintLoaded();
  const sound = soundOn.value;
  const odd = set.items.find((i) => isOdd(set, i.lang));
  const gendered = items.filter((i) => i.gender).map((i) => i.lang);

  async function hear() {
    for (const item of items) await speaker.speak(item.lang, item.form);
  }
  useEffect(() => {
    if (soundOn.peek()) void hear();
  }, [set.id]);

  function choose(lang: LangCode) {
    if (answer !== null) return; // one answer per round
    setAnswer(lang);
    oddStore.answer(set.id, isOdd(set, lang));
  }

  const missing = [...new Set(items.map((i) => i.lang))].filter((c) => !hasVoice(c));

  return (
    <div class="drift-round">
      <h3 id="odd-question">
        Which of these words for “{set.gloss}” is the odd one out?
      </h3>
      {!set.reviewed && <p class="muted drift-note">This entry has not been checked by a person yet.</p>}
      {sound && (
        <div class="drift-hear">
          <button type="button" class="btn btn-quiet" onClick={() => void hear()}>
            <span aria-hidden="true">🔊</span> Hear the four words
          </button>
          {missing.length > 0 && <p class="muted">No {langNames(missing)} voice on this device, so those forms stay silent.</p>}
        </div>
      )}
      <div role="group" aria-labelledby="odd-question" class="drift-odd-choices">
        {items.map((item) => {
          const g = genderTileFor(item.lang, item.gender, `odd-${set.id}-${item.lang}`);
          const isRight = answer !== null && isOdd(set, item.lang);
          const isWrong = answer === item.lang && !isRight;
          return (
            <Fragment key={item.lang}>
              <button
                type="button"
                lang={item.lang}
                data-lang={item.lang}
                aria-label={optionLabel(item)}
                aria-describedby={g.attrs['aria-describedby']}
                class={`btn word-face lang-${item.lang}${g.attrs.class ? ` ${g.attrs.class}` : ''}${isRight ? ' right' : ''}${isWrong ? ' wrong' : ''}`}
                style={g.attrs.style}
                aria-pressed={answer === item.lang}
                aria-disabled={answer !== null}
                onClick={() => choose(item.lang)}
              >
                <WordFace {...item} letter={g.letter} />
                {(isRight || isWrong) && (
                  <span class="verdict" aria-hidden="true">
                    {isRight ? '✓' : '✗'}
                  </span>
                )}
              </button>
              {g.description}
            </Fragment>
          );
        })}
      </div>
      <GenderLegend langs={gendered} />
      {answer !== null && odd && (
        <div class="drift-reveal" role="status" ref={revealRef}>
          <p>
            <strong>{isOdd(set, answer) ? 'Correct.' : 'Not quite.'}</strong> {odd.form} is the odd one out (
            {language(odd.lang).name}).
          </p>
          <p>{set.reason}</p>
          <button type="button" class="btn btn-primary" data-next onClick={onNext}>
            Next set
          </button>
        </div>
      )}
    </div>
  );
}
