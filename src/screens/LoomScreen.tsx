import { useEffect, useState } from 'preact/hooks';
import { events } from '../app/events';
import type { LangCode, Thread } from '../contracts/content';
import type { RoundState } from '../contracts/round';
import type { Speaker } from '../contracts/speaker';
import { language } from '../lang/languages';
import { fitCorners, SLOT, wordScale } from '../loom/geometry';
import { startIndex } from '../loom/progress';
import { createRound, isComplete, place } from '../loom/round';
import { loomThreadId, setLoomThread, soundOn } from '../settings/store';
import { cards, startScheduling } from '../srs/cardStore';
import { pickNext } from '../srs/picker';

interface Props {
  threads: Thread[];
  active: LangCode[];
  speaker: Speaker;
}

const INSTRUCTION = 'Tap a word, then tap its language.';

/** Remount (via `key`) when threads or active languages change. */
export function LoomScreen({ threads, active, speaker }: Props) {
  // the position lives in the settings store, so a remount (language change) or reload keeps it
  const [index, setIndex] = useState(() => startIndex(threads, loomThreadId.value));
  const [round, setRound] = useState<RoundState>(() => createRound(threads[index], active));
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState(INSTRUCTION);

  // background spaced repetition listens to placement events; it never shows in the UI
  useEffect(() => startScheduling(), []);

  function nextRound() {
    const picked = pickNext({ threads, active, cards: cards.value, now: new Date(), exclude: threads[index].id });
    const next = threads.indexOf(picked);
    setIndex(next);
    void setLoomThread(threads[next].id);
    setRound(createRound(threads[next], active));
    setSelected(null);
    setMessage(INSTRUCTION);
  }

  const corners = fitCorners(round.corners.length, SLOT).points;
  const done = isComplete(round);

  function onCorner(lang: LangCode) {
    if (!selected) return;
    const tile = round.tray.find((t) => t.id === selected)!;
    const outcome = place(round, selected, lang);
    setRound(outcome.round);
    setSelected(null);
    events.emit('placement', outcome.event);
    if (isComplete(outcome.round)) {
      const misses = Object.values(outcome.round.misses).reduce((a, b) => a + b, 0);
      events.emit('roundComplete', { threadId: outcome.round.thread.id, misses });
    }
    if (outcome.result === 'correct') {
      setMessage(`${tile.text} — ${language(lang).name}.`);
      if (soundOn.value) void speaker.speak(lang, tile.text);
    } else {
      setMessage(`Not ${language(lang).name}. Try another corner.`);
    }
  }

  return (
    <section class="loom" aria-label="The Loom">
      <div class="board">
        <svg viewBox="-50 -50 100 100" aria-hidden="true">
          <polygon class="frame" points={corners.map((p) => `${p.x},${p.y}`).join(' ')} />
          {round.corners.map((c, i) =>
            c.placed ? <line class="thread" x1="0" y1="0" x2={corners[i].x} y2={corners[i].y} /> : null,
          )}
        </svg>
        {round.corners.map((c, i) => (
          <button
            type="button"
            class={`corner${c.placed ? ' filled' : ''}`}
            data-lang={c.lang}
            style={{
              left: `${50 + corners[i].x}%`,
              top: `${50 + corners[i].y}%`,
              width: `${SLOT.w}%`,
              height: `${SLOT.h}%`,
            }}
            aria-label={`${language(c.lang).name} corner${c.placed ? `: ${c.placed}` : ', empty'}`}
            disabled={c.placed !== null || !selected}
            onClick={() => onCorner(c.lang)}
          >
            <span class="code">{c.lang.toUpperCase()}</span>
            <span class="word" style={{ '--fit': String(c.placed ? wordScale(c.placed) : 1) }}>
              {c.placed ?? '·'}
            </span>
          </button>
        ))}
      </div>

      <p class="status" role="status" aria-live="polite">
        {done ? `Woven: ${round.thread.gloss}.` : message}
      </p>

      {done ? (
        <button type="button" class="next" onClick={nextRound}>
          Next ▸
        </button>
      ) : (
        <div class="tray" aria-label="Words to place">
          {round.tray.map((t) => (
            <button
              type="button"
              class={`tile${selected === t.id ? ' selected' : ''}`}
              aria-pressed={selected === t.id}
              onClick={() => setSelected(selected === t.id ? null : t.id)}
            >
              {t.text}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
