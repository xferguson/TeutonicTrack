import { useRef, useState } from 'preact/hooks';
import '../loom/drag.css';
import { events } from '../app/events';
import type { LangCode, Thread } from '../contracts/content';
import type { RoundState } from '../contracts/round';
import type { Speaker } from '../contracts/speaker';
import { GenderLegend, genderTile, useGenderTintLoaded } from '../lang/genderView';
import { language } from '../lang/languages';
import { beginDrag, finishDrag, moveDrag, type DragState, type DropTarget } from '../loom/drag';
import { fitCorners, SLOT, wordScale } from '../loom/geometry';
import { FrayBoard } from '../loom/fray/FrayBoard';
import { planFray } from '../loom/fray/plan';
import type { FrayPlan } from '../loom/fray/round';
import { hintFor, showHint } from '../loom/hints';
import { startIndex } from '../loom/progress';
import { createRound, isComplete, place } from '../loom/round';
import { RoundEnd } from '../loom/roundEndView';
import { loomThreadId, setLoomThread, soundOn } from '../settings/store';
import { cards } from '../srs/cardStore';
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
  const [drag, setDrag] = useState<DragState | null>(null);
  // a strong thread comes frayed (mode switch); the first round is always the plain Loom
  const [fray, setFray] = useState<FrayPlan | null>(null);
  const frayRounds = useRef(0); // remounts the fray board even when the same thread comes round again
  const dragRef = useRef<DragState | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  // a drag ends in a click on the tile; swallow that one click
  const swallowClick = useRef(false);

  function updateDrag(next: DragState | null) {
    dragRef.current = next;
    setDrag(next);
  }

  function nextRound() {
    const picked = pickNext({ threads, active, cards: cards.value, now: new Date(), exclude: threads[index].id });
    const next = threads.indexOf(picked);
    setIndex(next);
    void setLoomThread(threads[next].id);
    setRound(createRound(threads[next], active));
    setFray(planFray(threads[next], active, cards.value));
    frayRounds.current += 1;
    setSelected(null);
    setMessage(INSTRUCTION);
  }

  const corners = fitCorners(round.corners.length, SLOT).points;
  const done = isComplete(round);

  function attempt(tileId: string, lang: LangCode) {
    const tile = round.tray.find((t) => t.id === tileId)!;
    const outcome = place(round, tileId, lang);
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

  function onCorner(lang: LangCode) {
    if (selected) attempt(selected, lang);
  }

  /** Empty corners currently on screen, as drop targets. */
  function dropTargets(): DropTarget<LangCode>[] {
    const els = boardRef.current?.querySelectorAll<HTMLElement>('.corner:not(.filled)') ?? [];
    return [...els].map((el) => ({ lang: el.dataset.lang as LangCode, rect: el.getBoundingClientRect() }));
  }

  function onTileDown(e: PointerEvent, tileId: string) {
    if (!e.isPrimary || dragRef.current) return;
    swallowClick.current = false;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    updateDrag(beginDrag(null, tileId, { pointerId: e.pointerId, x: e.clientX, y: e.clientY }));
  }

  function onTileMove(e: PointerEvent) {
    const d = dragRef.current;
    if (d) updateDrag(moveDrag(d, { pointerId: e.pointerId, x: e.clientX, y: e.clientY }));
  }

  function onTileUp(e: PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const result = finishDrag(d, { pointerId: e.pointerId, x: e.clientX, y: e.clientY }, dropTargets());
    if (!result) return;
    updateDrag(null);
    if (!result.moved) return;
    swallowClick.current = true;
    if (result.lang) attempt(result.tileId, result.lang);
  }

  function onTileCancel(e: PointerEvent) {
    if (dragRef.current?.pointerId === e.pointerId) updateDrag(null);
  }

  function onTileClick(tileId: string) {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    setSelected(selected === tileId ? null : tileId);
  }

  const hints = round.tray.filter((t) => showHint(round.misses[t.id]));
  useGenderTintLoaded();

  if (fray) return <FrayBoard key={frayRounds.current} thread={round.thread} plan={fray} speaker={speaker} onNext={nextRound} />;

  return (
    <section class="loom" aria-label="The Loom">
      <div class="board" ref={boardRef}>
        <svg viewBox="-50 -50 100 100" aria-hidden="true">
          <polygon class="frame" points={corners.map((p) => `${p.x},${p.y}`).join(' ')} />
          {round.corners.map((c, i) =>
            c.placed ? (
              <line
                class={`thread${done ? ' weave' : ''}`}
                style={{ '--i': String(i) }}
                pathLength="1"
                x1="0"
                y1="0"
                x2={corners[i].x}
                y2={corners[i].y}
              />
            ) : null,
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

      {!done &&
        hints.map((t) => (
          <p class="hint">
            “{t.text}”: {hintFor(t.text)}
          </p>
        ))}

      {done ? (
        <RoundEnd round={round} speaker={speaker} soundOn={soundOn.value} onNext={nextRound} />
      ) : (
        <div class="tray" aria-label="Words to place">
          {round.tray.map((t) => {
            const g = genderTile(round.thread, t.lang, `tile-${t.id}`);
            const dragged = drag?.tileId === t.id && drag.moved;
            return (
              <>
                <button
                  type="button"
                  class={`tile${selected === t.id ? ' selected' : ''}${dragged ? ' dragging' : ''}${g.attrs.class ? ` ${g.attrs.class}` : ''}`}
                  style={{ ...g.attrs.style, ...(dragged ? { transform: `translate(${drag.x - drag.startX}px, ${drag.y - drag.startY}px)` } : {}) }}
                  aria-pressed={selected === t.id}
                  aria-describedby={g.attrs['aria-describedby']}
                  onPointerDown={(e) => onTileDown(e, t.id)}
                  onPointerMove={onTileMove}
                  onPointerUp={onTileUp}
                  onPointerCancel={onTileCancel}
                  onClick={() => onTileClick(t.id)}
                >
                  {t.text}
                  {g.letter}
                </button>
                {g.description}
              </>
            );
          })}
        </div>
      )}
      {!done && <GenderLegend langs={round.tray.filter((t) => round.thread.gender?.[t.lang]).map((t) => t.lang)} />}
    </section>
  );
}
