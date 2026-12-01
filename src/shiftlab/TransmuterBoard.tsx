import { useState } from 'preact/hooks';
import './transmuter.css';
import type { LangCode } from '../contracts/content';
import type { RuleProgress } from '../contracts/shiftlab';
import type { Speaker } from '../contracts/speaker';
import { language } from '../lang/languages';
import { ruleCatalogue } from '../loom/roundEndRules';
import type { Random } from './detective';
import {
  buildSteps,
  buildTransmuter,
  isRight,
  transmuterGate,
  type Branch,
  type Segment,
  type TransmuterRule,
} from './transmuter';

// The catalogue is validated at load (parseCatalogue); the Transmuter reads the part it needs.
const RULES = ruleCatalogue.rules as unknown as TransmuterRule[];

/** The catalogue rules the learner has finished in the Detective. */
export const learnedRules = (progress: RuleProgress): TransmuterRule[] => RULES.filter((r) => progress.isLearned(r.id));

const titleOf = (id: string) => RULES.find((r) => r.id === id)?.title ?? id;

interface HomeProps {
  progress: RuleProgress;
  active: readonly LangCode[];
  onOpen: () => void;
}

/** The Transmuter's entry in the lab home: always listed, enabled once it can be played, with the reason in text when not. */
export function TransmuterHome({ progress, active, onOpen }: HomeProps) {
  const gate = transmuterGate(learnedRules(progress), active);
  return (
    <section class="transmuter-home" aria-label="Transmuter lab">
      <h3>Transmuter</h3>
      <p class="muted">Pick the rules that turn an English word into its cousins. It opens once you have learned two rules.</p>
      <button type="button" class="mode-button" disabled={!gate.open} aria-describedby={gate.open ? undefined : 'transmuter-reason'} onClick={onOpen}>
        Open the Transmuter
      </button>
      {!gate.open && (
        <p class="muted" id="transmuter-reason">
          {gate.reason}
        </p>
      )}
    </section>
  );
}

interface BoardProps {
  progress: RuleProgress;
  speaker: Speaker;
  soundOn: boolean;
  random: Random;
  active: readonly LangCode[];
  onDone: () => void;
}

export function TransmuterBoard(props: BoardProps) {
  const [round, setRound] = useState(0);
  return <Round key={round} {...props} onAnother={() => setRound(round + 1)} />;
}

function Marked({ parts, lang }: { parts: Segment[]; lang?: string }) {
  return (
    <span lang={lang}>
      {parts.map((p) => (p.changed ? <mark>{p.text}</mark> : p.text))}
    </span>
  );
}

function Round({ progress, speaker, soundOn: sound, random, active, onDone, onAnother }: BoardProps & { onAnother: () => void }) {
  const [rules] = useState(() => learnedRules(progress));
  const [puzzle] = useState(() => buildTransmuter(rules, active, random));
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [solved, setSolved] = useState<LangCode[]>([]);
  const [message, setMessage] = useState('');
  const [silent, setSilent] = useState<LangCode | null>(null);

  const back = (
    <button type="button" class="mode-button" onClick={onDone}>
      Back to the lab
    </button>
  );
  if (!puzzle) {
    return (
      <section class="transmuter" aria-label="Transmuter">
        <p role="status">There is no puzzle for your rules yet.</p>
        {back}
      </section>
    );
  }

  const say = (lang: LangCode, text: string) => {
    if (!sound) return;
    if (!speaker.available(lang)) {
      setSilent(lang);
      return;
    }
    setSilent(null);
    void speaker.speak(lang, text);
  };

  const toggle = (lang: LangCode, id: string) => {
    const now = picked[lang] ?? [];
    setPicked({ ...picked, [lang]: now.includes(id) ? now.filter((x) => x !== id) : [...now, id] });
  };

  const check = (branch: Branch) => {
    const name = language(branch.lang).name;
    if (!isRight(branch, picked[branch.lang] ?? [])) {
      setMessage(`Not quite for ${name}. Look at the letters of both words and try again.`);
      return;
    }
    setSolved([...solved, branch.lang]);
    setMessage(`${name}: ${puzzle.word} → ${branch.target}.`);
    say(branch.lang, branch.target);
  };

  const all = solved.length === puzzle.branches.length;

  return (
    <section class="transmuter" aria-label="Transmuter">
      <h3>Transmuter</h3>
      <p class="question" data-word={puzzle.word}>
        Which rules turn “{puzzle.word}” into each of these?
      </p>
      {puzzle.branches.map((b) => {
        const name = language(b.lang).name;
        const bcp47 = language(b.lang).bcp47;
        const done = solved.includes(b.lang);
        const chosen = picked[b.lang] ?? [];
        return (
          <div class={`branch${done ? ' solved' : ''}`} role="group" aria-label={name} data-lang={b.lang}>
            <p class="branch-form">
              <span>{puzzle.word} →</span>
              <span class="target" lang={bcp47} data-target={b.target}>
                {b.target}
              </span>
              {sound && (
                <button type="button" class="mode-button" onClick={() => say(b.lang, b.target)}>
                  Hear {b.target}
                </button>
              )}
            </p>
            <div class="tiles" role="group" aria-label={`Rule tiles for ${name}`}>
              {b.tiles.map((id) => (
                <button type="button" class="tile" aria-pressed={chosen.includes(id)} disabled={done} onClick={() => toggle(b.lang, id)}>
                  {titleOf(id)}
                </button>
              ))}
            </div>
            {!done && (
              <button type="button" class="mode-button" onClick={() => check(b)}>
                Check {name}
              </button>
            )}
            {done && (
              <ol class="steps" aria-label={`Steps for ${name}`}>
                {buildSteps(rules, puzzle.word, b.target, b.answer).map((s) => (
                  <li>
                    <strong>{titleOf(s.ruleId)}</strong>: {s.from} → {s.to}. <Marked parts={s.en} /> → <Marked parts={s.target} lang={bcp47} />
                  </li>
                ))}
              </ol>
            )}
          </div>
        );
      })}
      <p role="status" class="status">
        {message}
      </p>
      {silent && (
        <p class="muted" role="note">
          No voice for {language(silent).name} on this device.
        </p>
      )}
      {all && (
        <button type="button" class="mode-button" onClick={onAnother}>
          Another word
        </button>
      )}
      {back}
    </section>
  );
}
