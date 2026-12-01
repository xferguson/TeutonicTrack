import type { LangCode, Thread } from '../contracts/content';
import type { PlacementEvent, PlaceResult, RoundState, Tile } from '../contracts/round';

export type Shuffle = <T>(xs: T[]) => T[];

/** Fisher–Yates shuffle returning a new array. */
export const randomShuffle: Shuffle = (xs) => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/** Build a Loom round: English is the pre-placed clue, other active languages become tray tiles. */
export function createRound(thread: Thread, active: LangCode[], shuffle: Shuffle = randomShuffle): RoundState {
  const langs = [...new Set(active)].filter((l) => l !== 'en' && thread.forms[l] !== undefined);
  const tray: Tile[] = langs.map((lang) => ({ id: `${thread.id}:${lang}`, lang, text: thread.forms[lang]! }));
  return {
    thread,
    corners: [{ lang: 'en', placed: thread.forms.en }, ...langs.map((lang) => ({ lang, placed: null }))],
    tray: shuffle(tray),
    misses: {},
  };
}

export interface PlaceOutcome {
  result: PlaceResult;
  round: RoundState;
  event: PlacementEvent;
}

/**
 * Try to put a tray tile on a corner. A tile fits any empty corner whose form equals its text,
 * so identical forms (sv/da "hus") are interchangeable. Rounds are immutable.
 */
export function place(round: RoundState, tileId: string, cornerLang: LangCode): PlaceOutcome {
  const tile = round.tray.find((t) => t.id === tileId);
  if (!tile) throw new Error(`place: unknown tile ${tileId}`);
  const cornerIndex = round.corners.findIndex((c) => c.lang === cornerLang);
  if (cornerIndex < 0) throw new Error(`place: unknown corner ${cornerLang}`);

  const corner = round.corners[cornerIndex];
  const priorMisses = round.misses[tileId] ?? 0;
  const fits = corner.placed === null && round.thread.forms[cornerLang] === tile.text;
  const event: PlacementEvent = {
    threadId: round.thread.id,
    lang: cornerLang,
    result: fits ? 'correct' : 'wrong',
    priorMisses,
  };

  if (!fits) {
    return { result: 'wrong', event: { ...event, lang: tile.lang }, round: { ...round, misses: { ...round.misses, [tileId]: priorMisses + 1 } } };
  }
  const corners = round.corners.map((c, i) => (i === cornerIndex ? { ...c, placed: tile.text } : c));
  return { result: 'correct', event, round: { ...round, corners, tray: round.tray.filter((t) => t.id !== tileId) } };
}

export function isComplete(round: RoundState): boolean {
  return round.corners.every((c) => c.placed !== null);
}
