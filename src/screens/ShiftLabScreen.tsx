import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import '../shiftlab/shiftlab.css';
import type { LangCode, Thread } from '../contracts/content';
import type { RuleProgress } from '../contracts/shiftlab';
import type { Speaker } from '../contracts/speaker';
import { language } from '../lang/languages';
import { ruleCatalogue } from '../loom/roundEndRules';
import { activeLangs, soundOn } from '../settings/store';
import { eligibleLangs, pickPuzzle, type LabRule, type Random } from '../shiftlab/detective';
import { UNLOCK_THRESHOLD } from '../shiftlab/exposure';
import { ForecastMode } from '../shiftlab/ForecastBoard';
import { ruleProgress, shiftLabError, shiftLabLoaded } from '../shiftlab/store';
import { learnedRules as transmuterRules, TransmuterBoard, TransmuterHome } from '../shiftlab/TransmuterBoard';

/** What every lab mode is given when it opens on a rule. */
export interface ModeProps {
  rule: LabRule;
  progress: RuleProgress;
  speaker: Speaker;
  /** The threads of the active content source. */
  threads: readonly Thread[] | null;
  soundOn: boolean;
  random: Random;
  /** The languages the learner has switched on. */
  active: readonly LangCode[];
  /** Leave the mode and return to the lab home. */
  onDone: () => void;
}

/** One way to play a rule. Adding a mode means adding one entry to MODES below; nothing else changes. */
export interface LabMode {
  id: string;
  label: string;
  /** Whether this mode has something to play for the rule. */
  available: (rule: LabRule, active: readonly LangCode[]) => boolean;
  Play: (props: ModeProps) => ComponentChildren;
}

// One entry per line, so later modes add a line without touching their neighbours.
const MODES: LabMode[] = [
  { id: 'detective', label: 'Detective', available: (r, active) => eligibleLangs(r, active).length > 0, Play: DetectiveMode },
  { id: 'forecast', label: 'Forecast', available: (r, active) => r.languages.some((l) => active.includes(l)), Play: ForecastMode },
  // Whole-rulebook mode: it has its own entry in the lab home (TransmuterHome), so it is never offered per rule.
  { id: 'transmuter', label: 'Transmuter', available: () => false, Play: TransmuterBoard },
];

// The catalogue is validated at load (parseCatalogue); the round-end view only types the part it reads.
const RULES = ruleCatalogue.rules as unknown as LabRule[];

interface Props {
  progress?: RuleProgress;
  speaker: Speaker;
  /** Null until the content source has loaded. */
  threads: readonly Thread[] | null;
  random?: Random;
}

export function ShiftLabScreen({ progress = ruleProgress, speaker, threads, random = Math.random }: Props) {
  const [open, setOpen] = useState<{ mode: LabMode; rule: LabRule } | null>(null);
  const sound = soundOn.value;
  const active = activeLangs.value;

  if (open) {
    const { mode, rule } = open;
    return (
      <section class="lab" aria-label="Shift Lab">
        <h2>Shift Lab</h2>
        <mode.Play
          rule={rule}
          progress={progress}
          speaker={speaker}
          threads={threads}
          soundOn={sound}
          random={random}
          active={active}
          onDone={() => setOpen(null)}
        />
      </section>
    );
  }

  const openTransmuter = () => {
    const mode = MODES.find((m) => m.id === 'transmuter');
    const rule = transmuterRules(progress)[0];
    if (mode && rule) setOpen({ mode, rule });
  };
  const unlocked = progress.unlocked.value;
  const learnedRules = RULES.filter((r) => progress.isLearned(r.id));
  const ready = RULES.filter((r) => !progress.isLearned(r.id) && unlocked.has(r.id));
  const locked = RULES.filter((r) => !progress.isLearned(r.id) && !unlocked.has(r.id));

  return (
    <section class="lab" aria-label="Shift Lab">
      <h2>Shift Lab</h2>
      <p class="muted">Work out the sound shifts that turned one language into many. Rules open as you meet them in the Loom.</p>
      {shiftLabError.value && <p role="alert">{shiftLabError.value}</p>}
      {!shiftLabLoaded.value ? (
        <p class="muted">Loading…</p>
      ) : (
        <>
          {ready.length > 0 && (
            <section aria-label="Ready to investigate">
              <h3>Ready to investigate</h3>
              <ul class="rule-list">
                {ready.map((rule) => (
                  <li class="rule unlocked">
                    <RuleName rule={rule} />
                    {MODES.filter((m) => m.available(rule, active)).map((mode) => (
                      <button type="button" class="mode-button" onClick={() => setOpen({ mode, rule })}>
                        {mode.label}: {rule.title}
                      </button>
                    ))}
                    {!MODES.some((m) => m.available(rule, active)) && <span class="muted">{unplayable(rule, active)}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {learnedRules.length > 0 && (
            <section aria-label="Rulebook">
              <h3>Rulebook</h3>
              <ul class="rule-list">
                {learnedRules.map((rule) => (
                  <li class="rule learned">
                    <RuleName rule={rule} />
                    <WhyCard rule={rule} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          <TransmuterHome progress={progress} active={active} onOpen={openTransmuter} />
          <section aria-label="Still locked">
            <h3>Still locked</h3>
            <ul class="rule-list">
              {locked.map((rule) => (
                <li class="rule locked">
                  <RuleName rule={rule} />
                  <span class="met">
                    Met {Math.min(progress.exposure(rule.id), UNLOCK_THRESHOLD)} of {UNLOCK_THRESHOLD}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </section>
  );
}

/** Why a rule can't be played: its languages are switched off, or it has no puzzle at all. */
function unplayable(rule: LabRule, active: readonly LangCode[]): string {
  const off = rule.languages.filter((l) => !active.includes(l));
  const covered = rule.languages.some((l) => active.includes(l));
  if (covered) return 'No puzzle for this rule yet.';
  const names = off.map((l) => language(l).name);
  const list = names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
  return `Switch on ${list} in Settings to play this rule.`;
}

function LangChips({ langs }: { langs: LangCode[] }) {
  return (
    <>
      {langs.map((l) => (
        <span class="lang-chip" data-lang={l} title={language(l).name}>
          {l.toUpperCase()}
        </span>
      ))}
    </>
  );
}

function RuleName({ rule }: { rule: LabRule }) {
  return (
    <span class="rule-name">
      <span class="rule-title">{rule.title}</span> <LangChips langs={rule.languages} />
    </span>
  );
}

function WhyCard({ rule }: { rule: LabRule }) {
  return (
    <article class="why-card" aria-label={`Why: ${rule.title}`}>
      <p>{rule.why}</p>
    </article>
  );
}

function DetectiveMode({ rule, progress, speaker, soundOn: sound, random, active, onDone }: ModeProps) {
  const [puzzle] = useState(() => pickPuzzle(rule, random, active));
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [silent, setSilent] = useState<LangCode | null>(null);

  const back = (
    <button type="button" class="mode-button" onClick={onDone}>
      Back to the lab
    </button>
  );
  if (!puzzle) {
    return (
      <section class="detective" aria-label="Detective">
        <p role="status">There is no puzzle for this rule yet.</p>
        {back}
      </section>
    );
  }
  const lang = puzzle.lang;
  const name = language(lang).name;
  const bcp47 = language(lang).bcp47;

  const say = (text: string) => {
    if (!sound) return;
    if (!speaker.available(lang)) {
      setSilent(lang);
      return;
    }
    setSilent(null);
    void speaker.speak(lang, text);
  };

  const choose = (choice: string) => {
    if (choice !== puzzle.answer) {
      setWrong([...wrong, choice]);
      return;
    }
    setSolved(true);
    progress.markLearned(rule.id);
    say(choice);
  };

  return (
    <section class="detective" aria-label="Detective" data-lang={lang}>
      <h3>Detective</h3>
      <p>Look at these pairs. What do you notice?</p>
      <ul class="pairs" aria-label="Examples">
        {puzzle.pairs.map((p) => (
          <li>
            <button type="button" class="pair" onClick={() => say(p.target)}>
              <span>{p.en}</span> → <span class="target" lang={bcp47}>{p.target}</span>
            </button>
          </li>
        ))}
      </ul>
      <p class="question" data-prompt={puzzle.prompt}>
        What is the {name} for “{puzzle.prompt}”?
      </p>
      <div class="choices" role="group" aria-label="Choices">
        {puzzle.choices.map((c) => (
          <button
            type="button"
            class={`choice${solved && c === puzzle.answer ? ' right' : ''}`}
            lang={bcp47}
            disabled={solved || wrong.includes(c)}
            onClick={() => choose(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <p role="status" class="status">
        {solved
          ? `Yes: ${puzzle.answer}.`
          : wrong.length > 0
            ? 'Not quite. Look at the pairs again and try another.'
            : ''}
      </p>
      {silent && <p class="muted" role="note">No voice for {language(silent).name} on this device.</p>}
      {solved && (
        <>
          <article class="why-card" aria-label="Why">
            <p>
              <strong>{rule.title}.</strong> {rule.why}
            </p>
          </article>
          {back}
        </>
      )}
      {!solved && back}
    </section>
  );
}
