import { signal } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import './forecast.css';
import { events } from '../app/events';
import type { CardRecord } from '../contracts/cards';
import type { LangCode, Thread } from '../contracts/content';
import type { PlacementEvent } from '../contracts/round';
import { language } from '../lang/languages';
import { ruleCatalogue } from '../loom/roundEndRules';
import type { ModeProps } from '../screens/ShiftLabScreen';
import { cards as storedCards, loadCards } from '../srs/cardStore';
import {
  answer,
  highlight,
  isComplete,
  loadSeen,
  newSession,
  pickRound,
  useHint,
  whyNoRound,
  type ForecastRule,
  type Outcome,
  type PickInput,
} from './forecast';

/** The threads of the active content source; set once at startup by the composition root, null until loaded. */
export const forecastThreads = signal<readonly Thread[] | null>(null);

// The catalogue is validated at load (parseCatalogue); Forecast reads the parts it needs.
const RULES = ruleCatalogue.rules as unknown as ForecastRule[];

const HOW: Record<Outcome, string> = { first: 'first try', hint: 'after a hint', miss: 'after a miss' };

interface BoardProps extends ModeProps {
  threads: readonly Thread[];
  cards: ReadonlyMap<string, CardRecord>;
  /** Where placements are reported; the app's event bus by default, so the scheduler hears them. */
  emit?: (event: PlacementEvent) => void;
}

const emitPlacement = (event: PlacementEvent) => events.emit('placement', event);

/** The Forecast mode as the lab opens it: supplies the app's threads and cards. */
export function ForecastMode(props: ModeProps) {
  const threads = forecastThreads.value;
  const [seen, setSeen] = useState<ReadonlyMap<string, CardRecord> | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  // "Never seen" is judged only after the stored cards have loaded.
  useEffect(() => {
    loadSeen(loadCards, () => storedCards.peek()).then(setSeen, (err: unknown) => {
      console.error('Could not load your words', err);
      setFailure('Your words could not be loaded, so Forecast cannot tell which are new.');
    });
  }, []);
  if (failure) return <p role="alert">{failure}</p>;
  if (!threads || !seen) return <p class="muted" role="status">Loading your words…</p>;
  return <ForecastBoard {...props} threads={threads} cards={seen} />;
}

export function ForecastBoard({
  rule: opened,
  speaker,
  soundOn: sound,
  random,
  active,
  onDone,
  threads,
  cards,
  emit = emitPlacement,
}: BoardProps) {
  const rule = RULES.find((r) => r.id === opened.id) ?? (opened as ForecastRule);
  const input: PickInput = { threads, cards, active, rule, rules: RULES };
  const [round] = useState(() => pickRound(input, random));
  const [session, setSession] = useState(() => (round ? newSession(round) : null));
  const [silent, setSilent] = useState<LangCode | null>(null);
  const [slip, setSlip] = useState(false);

  const back = (
    <button type="button" class="mode-button" onClick={onDone}>
      Back to the lab
    </button>
  );

  if (!round || !session) {
    const message =
      whyNoRound(input) === 'all-seen'
        ? `You have already met every word that shows “${rule.title}” in the Loom, so there is nothing new to forecast. Switch on more languages in Settings, or play the Loom to open new words.`
        : `No words show “${rule.title}” in the languages you have switched on. Switch on more languages in Settings, or play the Loom to meet more words.`;
    return (
      <section class="forecast" aria-label="Forecast">
        <h3>Forecast</h3>
        <p role="status">{message}</p>
        {back}
      </section>
    );
  }

  const done = isComplete(session, round);
  const shownRules = [...new Map(round.items.flatMap((i) => i.rules).map((r) => [r.id, r])).values()];

  const say = (lang: LangCode, text: string) => {
    if (!sound) return;
    if (!speaker.available(lang)) {
      setSilent(lang);
      return;
    }
    setSilent(null);
    void speaker.speak(lang, text);
  };

  const choose = (lang: LangCode, choice: string) => {
    const next = answer(session, round, lang, choice);
    if (!next.event) return;
    setSession(next.state);
    emit(next.event);
    setSlip(next.event.result === 'wrong');
    if (next.event.result === 'correct') say(lang, choice);
  };

  return (
    <section class="forecast" aria-label="Forecast" data-thread={round.thread.id}>
      <h3>Forecast</h3>
      <p class="question">
        You have not met <strong>{round.thread.forms.en}</strong> yet. Which form does each language use?
      </p>
      {round.items.map((item) => {
        const { name, bcp47 } = language(item.lang);
        const state = session.items[item.lang];
        return (
          <div class="forecast-lang" role="group" aria-label={name} data-lang={item.lang}>
            <p class="lang-name" aria-hidden="true">
              {name}
            </p>
            <div class="choices">
              {item.choices.map((c) => (
                <button
                  type="button"
                  class={`choice${state?.outcome && c === item.answer ? ' right' : ''}`}
                  lang={bcp47}
                  aria-label={`${name}: ${c}`}
                  disabled={state?.outcome !== undefined || (state?.wrong.includes(c) ?? false)}
                  onClick={() => choose(item.lang, c)}
                >
                  {session.hintUsed
                    ? highlight(c, item.rules).map((s) => (s.hit ? <mark>{s.text}</mark> : s.text))
                    : c}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {session.hintUsed && (
        <div class="forecast-hint" role="note">
          {round.items.map((item) => (
            <p>
              <strong>{language(item.lang).name}:</strong>{' '}
              {item.rules.length > 0 ? item.rules.map((r) => r.title).join(', ') : 'no sound rule is marked on this form'}
            </p>
          ))}
        </div>
      )}
      <div role="status" class="status results">
        {round.items.map((item) => {
          const outcome = session.items[item.lang]?.outcome;
          return outcome ? (
            <p>
              {language(item.lang).name}: {item.answer}, {HOW[outcome]}
            </p>
          ) : null;
        })}
        {slip && !done && <p>Not quite. Try another form.</p>}
        {done && <p>All matched.</p>}
      </div>
      {silent && <p class="muted" role="note">No voice for {language(silent).name} on this device.</p>}
      {!done && (
        <button type="button" class="mode-button" disabled={session.hintUsed} onClick={() => setSession(useHint(session))}>
          Hint
        </button>
      )}
      {done && shownRules.map((r) => (
        <article class="why-card" aria-label={`Why: ${r.title}`}>
          <p>
            <strong>{r.title}.</strong> {r.why}
          </p>
        </article>
      ))}
      {back}
    </section>
  );
}
