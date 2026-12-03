import '../drift/drift.css';
import { Fragment, type ComponentChild } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import driftJson from '../../data/drift/drift.json';
import { useVoiceAvailability } from '../audio/useVoiceAvailability';
import type { LangCode } from '../contracts/content';
import type { DriftData, DriftPair } from '../contracts/drift';
import type { Speaker } from '../contracts/speaker';
import { OddOneOutMode } from '../drift/OddOneOutBoard';
import { oddUnlockReason } from '../drift/oddOneOut';
import { validateDrift } from '../drift/schema';
import { nextPair, shuffleChoices, type DriftProgress } from '../drift/round';
import { answerPair, loadDrift, loadError, loaded, progress, saveError } from '../drift/store';
import { useRevealIntoView } from '../drift/useRevealIntoView';
import { WordCard, WordInfo, type Word } from '../drift/WordCard';
import { GenderLegend, useGenderTintLoaded } from '../lang/genderView';
import { language } from '../lang/languages';
import { activeLangs, settingsLoaded, soundOn } from '../settings/store';

/** What every mode gets. */
interface ModeProps {
  data: DriftData;
  active: readonly LangCode[];
  speaker: Speaker;
}

/** One way to play. DR3 adds an entry here; nothing else in this file needs to change. */
interface DriftMode {
  id: string;
  label: string;
  /** One line saying what the game asks, shown under the switch. */
  about: string;
  Component: (props: ModeProps) => ComponentChild;
  /** Why the mode is not offered yet, given the pair progress; null or absent when it is open. */
  lockedReason?: (pairs: DriftProgress) => string | null;
}

const MODES: DriftMode[] = [
  {
    id: 'meaning',
    label: 'What does it mean?',
    about: 'Two related words: guess what a cousin word means today.',
    Component: MeaningRound,
  },
  {
    id: 'odd',
    label: 'Odd one out',
    about: 'Four words for one meaning: spot the one from a different root.',
    Component: OddOneOutMode,
    lockedReason: oddUnlockReason,
  },
];

function langNames(codes: readonly LangCode[]): string {
  return codes.map((c) => language(c).name).join(', ');
}

/** Says which languages the learner could turn on when none of the active ones has an entry. */
function NothingToPlay({ pairs, noun }: { pairs: readonly { lang: LangCode }[]; noun: string }) {
  const have = [...new Set(pairs.map((p) => p.lang))];
  return (
    <p class="muted">
      No {noun} in the languages you have turned on. There are {noun} in {langNames(have)}: turn on at least one of
      them in Settings.
    </p>
  );
}

function MeaningRound({ data, active, speaker }: ModeProps) {
  const [pair, setPair] = useState<DriftPair | null>(() =>
    nextPair(data.pairs, active, progress.value, Math.random),
  );
  if (!pair) return <NothingToPlay pairs={data.pairs} noun="pairs" />;
  return (
    <Round
      key={pair.id}
      pair={pair}
      speaker={speaker}
      onNext={() => setPair(nextPair(data.pairs, active, progress.value, Math.random, pair.id))}
    />
  );
}

function Round({ pair, speaker, onNext }: { pair: DriftPair; speaker: Speaker; onNext: () => void }) {
  const [choices] = useState(() => shuffleChoices(pair, Math.random));
  const [answer, setAnswer] = useState<string | null>(null);
  const [opened, setOpened] = useState<LangCode | null>(null);
  const hasVoice = useVoiceAvailability();
  const revealRef = useRevealIntoView<HTMLDivElement>(answer !== null);
  useGenderTintLoaded();
  const sound = soundOn.value;
  const right = answer === pair.foreign.meaning;
  const name = language(pair.lang).name;

  async function hear() {
    await speaker.speak(pair.lang, pair.foreign.form);
    await speaker.speak('en', pair.english.form);
  }
  useEffect(() => {
    if (soundOn.peek()) void hear();
  }, [pair.id]);

  function choose(choice: string) {
    if (answer !== null) return; // one answer per round
    setAnswer(choice);
    answerPair(pair.id, choice === pair.foreign.meaning);
  }

  const words: Word[] = [
    { lang: 'en', form: pair.english.form },
    { lang: pair.lang, form: pair.foreign.form, gender: pair.foreign.gender },
  ];
  const shownWord = words.find((w) => w.lang === opened);
  const missing = (['en', pair.lang] as LangCode[]).filter((c) => !hasVoice(c));

  return (
    <div class="drift-round">
      <div class="drift-forms">
        {words.map((w, i) => (
          <Fragment key={w.lang}>
            {i > 0 && (
              <span class="drift-link" aria-hidden="true">
                ↔
              </span>
            )}
            <WordCard
              word={w}
              idBase={`drift-${pair.id}-${w.lang}`}
              open={opened === w.lang}
              infoId="drift-word-info"
              onToggle={() => setOpened(opened === w.lang ? null : w.lang)}
            />
          </Fragment>
        ))}
      </div>
      {shownWord ? (
        <WordInfo word={shownWord} id="drift-word-info" />
      ) : (
        <p class="muted drift-tip">Tap a word to see its language and gender.</p>
      )}
      {pair.foreign.gender && <GenderLegend langs={[pair.lang]} />}
      {!pair.reviewed && <p class="muted drift-note">This entry has not been checked by a person yet.</p>}
      {sound && (
        <div class="drift-hear">
          <button type="button" class="btn btn-quiet" onClick={() => void hear()}>
            <span aria-hidden="true">🔊</span> Hear both forms
          </button>
          {missing.length > 0 && <p class="muted">No {langNames(missing)} voice on this device, so that form stays silent.</p>}
        </div>
      )}
      <h3 id="drift-question">
        What does the {name} word <em lang={pair.lang}>{pair.foreign.form}</em> mean today?
      </h3>
      <div role="group" aria-labelledby="drift-question" class="drift-choices">
        {choices.map((c) => {
          const isRight = answer !== null && c === pair.foreign.meaning;
          const isWrong = answer === c && !right;
          return (
            <button
              type="button"
              key={c}
              class={`btn drift-choice${isRight ? ' right' : ''}${isWrong ? ' wrong' : ''}`}
              aria-pressed={answer === c}
              aria-disabled={answer !== null}
              onClick={() => choose(c)}
            >
              <span>{c}</span>
              {(isRight || isWrong) && (
                <span class="verdict" aria-hidden="true">
                  {isRight ? '✓' : '✗'}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {answer !== null && (
        <div class="drift-reveal" role="status" ref={revealRef}>
          <p>
            <strong>{right ? 'Correct.' : 'Not quite.'}</strong> {pair.foreign.form} means “{pair.foreign.meaning}”
            today.
          </p>
          <p>
            {pair.english.form} means “{pair.english.meaning}”.
          </p>
          <p>{pair.history}</p>
          <p class="muted">Shared ancestor: {pair.ancestor}</p>
          <button type="button" class="btn btn-primary" data-next onClick={onNext}>
            Next pair
          </button>
        </div>
      )}
    </div>
  );
}

interface Props {
  /** Defaults to the bundled data/drift/drift.json (validated); tests can pass their own. */
  data?: unknown;
  speaker: Speaker;
}

export function DriftScreen({ data: raw = driftJson, speaker }: Props) {
  const [modeId, setModeId] = useState(MODES[0].id);
  useEffect(() => void loadDrift(), []);
  const parsed = useMemo(() => {
    try {
      return { data: validateDrift(raw), error: null };
    } catch (err) {
      return { data: null, error: String(err) };
    }
  }, [raw]);
  // until the stored progress is read, gated modes stay out of sight rather than flash open or locked
  const reasonFor = (m: DriftMode) => (loaded.value ? (m.lockedReason?.(progress.value) ?? null) : null);
  const shown = MODES.filter((m) => !m.lockedReason || loaded.value);
  const open = shown.filter((m) => reasonFor(m) === null);
  const mode = open.find((m) => m.id === modeId) ?? open[0];

  return (
    <section class="drift" aria-label="Drift">
      <h2>Drift</h2>
      <p class="muted">Follow words as their meanings wander between languages.</p>
      {parsed.error && <p role="alert">Could not load the Drift pairs: {parsed.error}</p>}
      {loadError.value && <p role="alert">Your saved Drift progress could not be read, so new answers will not be saved: {loadError.value}</p>}
      {saveError.value && <p role="alert">Could not save your Drift progress. It will be lost when you close the app.</p>}
      <p id="drift-modes-label" class="segmented-label">
        Game
      </p>
      <div role="group" aria-labelledby="drift-modes-label" class="segmented drift-modes">
        {shown.map((m) => {
          const reason = reasonFor(m);
          return (
            <button
              type="button"
              key={m.id}
              aria-pressed={m.id === mode.id}
              disabled={reason !== null}
              aria-describedby={reason !== null ? `drift-locked-${m.id}` : undefined}
              onClick={() => setModeId(m.id)}
            >
              {reason !== null && <span aria-hidden="true">🔒 </span>}
              {m.label}
            </button>
          );
        })}
      </div>
      <p class="drift-mode-about">{mode.about}</p>
      {shown.map((m) => {
        const reason = reasonFor(m);
        return (
          reason && (
            <p class="muted drift-locked" id={`drift-locked-${m.id}`} key={m.id}>
              {reason}
            </p>
          )
        );
      })}
      {parsed.data &&
        (loaded.value && settingsLoaded.value ? (
          <mode.Component key={mode.id} data={parsed.data} active={activeLangs.value} speaker={speaker} />
        ) : (
          <p class="muted">Loading…</p>
        ))}
    </section>
  );
}
