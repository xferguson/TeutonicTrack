import { useEffect, useState } from 'preact/hooks';
import './roundEnd.css';
import type { LangCode } from '../contracts/content';
import type { RoundState } from '../contracts/round';
import type { Speaker } from '../contracts/speaker';
import { language } from '../lang/languages';
import { speakSet, whyNotes, type RuleCatalogue } from './roundEnd';
import { ruleCatalogue } from './roundEndRules';

interface Props {
  round: RoundState;
  speaker: Speaker;
  soundOn: boolean;
  onNext: () => void;
  catalogue?: RuleCatalogue;
}

/** One loop per language, each in its own ink, turned so they cross like interlace. */
function Knot({ langs }: { langs: LangCode[] }) {
  return (
    <svg class="knot" viewBox="-20 -20 40 40" role="img" aria-label="Woven knot">
      {langs.map((lang, i) => (
        <ellipse
          rx="15"
          ry="6.5"
          style={{ stroke: `var(--lang-${lang}, var(--accent))` }}
          transform={`rotate(${(i * 180) / langs.length})`}
        />
      ))}
    </svg>
  );
}

function listNames(langs: LangCode[]): string {
  const names = langs.map((l) => language(l).name);
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** What follows a finished round: the knot, the set spoken in order, an optional "Why?" and Next. */
export function RoundEnd({ round, speaker, soundOn, onNext, catalogue = ruleCatalogue }: Props) {
  const [open, setOpen] = useState(false);
  const [silent, setSilent] = useState<LangCode[]>([]);
  const notes = whyNotes(
    round.thread,
    catalogue,
    round.corners.map((c) => c.lang),
  );

  // speak the full set once; leaving (Next) stops it before the next word
  useEffect(() => {
    if (!soundOn) return;
    let stopped = false;
    const words = round.corners.flatMap((c) => (c.placed ? [{ lang: c.lang, text: c.placed }] : []));
    void speakSet(speaker, words, () => stopped).then((out) => {
      if (!stopped) setSilent(out.silent);
    });
    return () => {
      stopped = true;
    };
  }, []);

  return (
    <div class="round-end">
      <Knot langs={round.corners.map((c) => c.lang)} />
      {silent.length > 0 && (
        <p class="round-end-notice" role="note">
          No voice for {listNames(silent)} on this device.
        </p>
      )}
      {notes.length > 0 && (
        <>
          <button type="button" class="why-chip" aria-expanded={open} aria-controls="why-notes" onClick={() => setOpen(!open)}>
            Why?
          </button>
          <div id="why-notes" class="why-notes" hidden={!open}>
            {notes.map((n) => (
              <p>
                {n.title && <strong>{n.title}. </strong>}
                {n.text}
              </p>
            ))}
          </div>
        </>
      )}
      <button type="button" class="next" onClick={onNext}>
        Next ▸
      </button>
    </div>
  );
}
