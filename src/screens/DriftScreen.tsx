import '../drift/drift.css';
import type { ComponentChild } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import driftJson from '../../data/drift/drift.json';
import { createWebSpeaker } from '../audio/webSpeaker';
import { useVoiceAvailability } from '../audio/useVoiceAvailability';
import type { LangCode } from '../contracts/content';
import type { DriftData, DriftPair } from '../contracts/drift';
import type { Speaker } from '../contracts/speaker';
import { OddOneOutMode } from '../drift/OddOneOutBoard';
import { oddUnlockReason } from '../drift/oddOneOut';
import { validateDrift } from '../drift/schema';
import { nextPair, shuffleChoices, type DriftProgress } from '../drift/round';
import { answerPair, loadDrift, loadError, loaded, progress, saveError } from '../drift/store';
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
  Component: (props: ModeProps) => ComponentChild;
  /** Why the mode is not offered yet, given the pair progress; null or absent when it is open. */
  lockedReason?: (pairs: DriftProgress) => string | null;
}

const MODES: DriftMode[] = [
  { id: 'meaning', label: 'What does it mean?', Component: MeaningRound },
  { id: 'odd', label: 'Odd one out', Component: OddOneOutMode, lockedReason: oddUnlockReason },
];

let sharedSpeaker: Speaker | undefined;
const defaultSpeaker = () => (sharedSpeaker ??= createWebSpeaker());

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
  const hasVoice = useVoiceAvailability();
  const sound = soundOn.value;
  const right = answer === pair.foreign.meaning;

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

  const missing = (['en', pair.lang] as LangCode[]).filter((c) => !hasVoice(c));

  return (
    <div class="drift-round">
      <div class="drift-forms">
        <span class="drift-form lang-en" lang="en">
          {pair.english.form}
        </span>
        <span class="drift-form" aria-hidden="true">
          ↔
        </span>
        <span class={`drift-form lang-${pair.lang}`} lang={pair.lang}>
          {pair.foreign.form}
        </span>
      </div>
      {!pair.reviewed && <p class="muted drift-note">This entry has not been checked by a person yet.</p>}
      {sound && (
        <>
          <button type="button" onClick={() => void hear()}>
            Hear both forms
          </button>
          {missing.length > 0 && <p class="muted">No {langNames(missing)} voice on this device, so that form stays silent.</p>}
        </>
      )}
      <h3 id="drift-question">
        What does <em lang={pair.lang}>{pair.foreign.form}</em> mean today?
      </h3>
      <div role="group" aria-labelledby="drift-question" class="drift-choices">
        {choices.map((c) => (
          <button
            type="button"
            key={c}
            class={answer !== null && c === pair.foreign.meaning ? 'right' : undefined}
            aria-pressed={answer === c}
            aria-disabled={answer !== null}
            onClick={() => choose(c)}
          >
            {c}
          </button>
        ))}
      </div>
      {answer !== null && (
        <div class="drift-reveal" role="status">
          <p>
            <strong>{right ? 'Correct.' : 'Not quite.'}</strong> {pair.foreign.form} means “{pair.foreign.meaning}”
            today.
          </p>
          <p>
            {pair.english.form} means “{pair.english.meaning}”.
          </p>
          <p>{pair.history}</p>
          <p class="muted">Shared ancestor: {pair.ancestor}</p>
          <button type="button" onClick={onNext}>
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
  speaker?: Speaker;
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
  // until the stored progress is read, gated modes stay out of sight rather than flash open
  const reasonFor = (m: DriftMode) => (loaded.value ? (m.lockedReason?.(progress.value) ?? null) : null);
  const open = MODES.filter((m) => !m.lockedReason || (loaded.value && !reasonFor(m)));
  const mode = open.find((m) => m.id === modeId) ?? open[0];

  return (
    <section class="drift" aria-label="Drift">
      <h2>Drift</h2>
      <p class="muted">Follow words as their meanings wander between languages.</p>
      {parsed.error && <p role="alert">Could not load the Drift pairs: {parsed.error}</p>}
      {loadError.value && <p role="alert">Your saved Drift progress could not be read, so new answers will not be saved: {loadError.value}</p>}
      {saveError.value && <p role="alert">Could not save your Drift progress. It will be lost when you close the app.</p>}
      <div role="group" aria-label="Modes" class="drift-modes">
        {open.map((m) => (
          <button type="button" key={m.id} aria-pressed={m.id === mode.id} onClick={() => setModeId(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      {MODES.map((m) => {
        const reason = reasonFor(m);
        return reason && <p class="muted" key={m.id}>{reason}</p>;
      })}
      {parsed.data &&
        (loaded.value && settingsLoaded.value ? (
          <mode.Component key={mode.id} data={parsed.data} active={activeLangs.value} speaker={speaker ?? defaultSpeaker()} />
        ) : (
          <p class="muted">Loading…</p>
        ))}
    </section>
  );
}
