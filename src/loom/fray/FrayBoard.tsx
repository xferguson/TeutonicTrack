import { useRef, useState } from 'preact/hooks';
import '../drag.css';
import '../fray.css';
import { events } from '../../app/events';
import type { Thread } from '../../contracts/content';
import type { Speaker } from '../../contracts/speaker';
import { GenderLegend, useGenderTile } from '../../lang/genderView';
import { language } from '../../lang/languages';
import { soundOn } from '../../settings/store';
import { beginDrag, finishDrag, moveDrag, type DragState, type DropTarget } from '../drag';
import { randomShuffle } from '../round';
import { createFray, isFrayComplete, placeLetter, type FrayPlan } from './round';

interface Props {
  thread: Thread;
  plan: FrayPlan;
  speaker: Speaker;
  onNext: () => void;
}

const INSTRUCTION = 'Tap a letter, then tap a gap.';

/** The fray tier: one word of a strong thread arrives with letters missing, to be rebuilt from letter tiles. */
export function FrayBoard({ thread, plan, speaker, onNext }: Props) {
  const [state, setState] = useState(() => createFray(plan, randomShuffle));
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState(INSTRUCTION);
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const swallowClick = useRef(false);
  const done = isFrayComplete(state);
  const lang = language(plan.lang);
  const gender = useGenderTile(thread, plan.lang, 'fray');

  function updateDrag(next: DragState | null) {
    dragRef.current = next;
    setDrag(next);
  }

  function attempt(tileId: string, gap: number) {
    const out = placeLetter(state, tileId, gap);
    setState(out.state);
    setSelected(null);
    if (out.event) events.emit('placement', out.event);
    if (isFrayComplete(out.state)) {
      events.emit('roundComplete', { threadId: plan.threadId, misses: out.state.misses });
      setMessage(`Rebuilt: ${plan.word} — ${lang.name}.`);
      if (soundOn.value) void speaker.speak(plan.lang, plan.word);
    } else {
      setMessage(out.result === 'correct' ? INSTRUCTION : 'Not that letter. Try another gap.');
    }
  }

  /** Open gaps on screen, as drop targets. A gap's key is its character index (drag.ts only needs a string key). */
  function dropTargets(): DropTarget[] {
    const els = rootRef.current?.querySelectorAll<HTMLElement>('.fray-gap:not(.filled)') ?? [];
    return [...els].map((el) => ({ lang: el.dataset.index ?? '', rect: el.getBoundingClientRect() }));
  }

  function onDown(e: PointerEvent, id: string) {
    if (!e.isPrimary || dragRef.current) return;
    swallowClick.current = false;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    updateDrag(beginDrag(null, id, { pointerId: e.pointerId, x: e.clientX, y: e.clientY }));
  }

  function onMove(e: PointerEvent) {
    const d = dragRef.current;
    if (d) updateDrag(moveDrag(d, { pointerId: e.pointerId, x: e.clientX, y: e.clientY }));
  }

  function onUp(e: PointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const result = finishDrag(d, { pointerId: e.pointerId, x: e.clientX, y: e.clientY }, dropTargets());
    if (!result) return;
    updateDrag(null);
    if (!result.moved) return;
    swallowClick.current = true;
    if (result.lang) attempt(result.tileId, Number(result.lang));
  }

  function onCancel(e: PointerEvent) {
    if (dragRef.current?.pointerId === e.pointerId) updateDrag(null);
  }

  function onLetterClick(id: string) {
    if (swallowClick.current) {
      swallowClick.current = false;
      return;
    }
    setSelected(selected === id ? null : id);
  }

  return (
    <section class="loom" aria-label="The Loom">
      <div class="fray" ref={rootRef} data-word={plan.word} data-lang={plan.lang} style={{ '--lang': `var(--lang-${plan.lang}, var(--accent))` }}>
        <p class="fray-clue">
          <span class="code">{plan.lang.toUpperCase()}</span> {thread.forms.en}
          {gender.mark}
        </p>
        <GenderLegend langs={gender.mark ? [plan.lang] : []} />
        <div class={`fray-word${gender.attrs.class ? ` ${gender.attrs.class}` : ''}`} style={gender.attrs.style} aria-describedby={gender.attrs['aria-describedby']} role="group" aria-label={`${lang.name} word to rebuild`}>
          {state.chars.map((c, i) => {
            if (!plan.gaps.includes(i)) return <span class="fray-char">{c}</span>;
            const n = plan.gaps.indexOf(i) + 1;
            const placed = state.filled[i];
            return (
              <button
                type="button"
                class={`fray-gap${placed !== undefined ? ' filled' : ''}`}
                data-index={i}
                aria-label={placed !== undefined ? `Letter ${n}: ${placed}` : `Missing letter ${n} of ${plan.gaps.length}`}
                disabled={placed !== undefined || !selected}
                onClick={() => selected && attempt(selected, i)}
              >
                {placed ?? '_'}
              </button>
            );
          })}
        </div>
      </div>

      <p class="status" role="status" aria-live="polite">
        {message}
      </p>

      {done ? (
        <button type="button" class="next" onClick={onNext}>
          Next ▸
        </button>
      ) : (
        <div class="tray" role="group" aria-label="Letters to place">
          {state.tray.map((t) => (
            <button
              type="button"
              class={`tile fray-letter${selected === t.id ? ' selected' : ''}${drag?.tileId === t.id && drag.moved ? ' dragging' : ''}`}
              style={drag?.tileId === t.id && drag.moved ? { transform: `translate(${drag.x - drag.startX}px, ${drag.y - drag.startY}px)` } : undefined}
              aria-pressed={selected === t.id}
              onPointerDown={(e) => onDown(e, t.id)}
              onPointerMove={onMove}
              onPointerUp={onUp}
              onPointerCancel={onCancel}
              onClick={() => onLetterClick(t.id)}
            >
              {t.letter}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
