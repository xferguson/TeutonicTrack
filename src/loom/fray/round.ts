import type { LangCode } from '../../contracts/content';
import type { PlacementEvent, PlaceResult } from '../../contracts/round';

export type Shuffle = <T>(xs: T[]) => T[];

/** What to fray: one word, and which of its letters (indices into `Array.from(word)`) go missing. */
export interface FrayPlan {
  threadId: string;
  lang: LangCode;
  word: string;
  gaps: number[];
  /** Extra letters in the tray that fit no gap, so the choice is never forced. */
  decoys: string[];
}

export interface FrayLetter {
  id: string;
  letter: string;
}

export interface FrayState {
  plan: FrayPlan;
  /** The word as characters. */
  chars: string[];
  /** Letters placed so far, by character index. */
  filled: Record<number, string>;
  /** Letter tiles still in the tray. */
  tray: FrayLetter[];
  /** Wrong placements so far. */
  misses: number;
}

export function createFray(plan: FrayPlan, shuffle: Shuffle): FrayState {
  const chars = Array.from(plan.word);
  for (const g of plan.gaps) if (!Number.isInteger(g) || g < 0 || g >= chars.length) throw new Error(`createFray: gap ${g} is outside "${plan.word}"`);
  const id = (n: number | string) => `${plan.threadId}:${plan.lang}:${n}`;
  const tray = shuffle([
    ...plan.gaps.map((g) => ({ id: id(g), letter: chars[g] })),
    ...plan.decoys.map((letter, i) => ({ id: id(`decoy${i}`), letter })),
  ]);
  return { plan, chars, filled: {}, tray, misses: 0 };
}

export function isFrayComplete(state: FrayState): boolean {
  return state.plan.gaps.every((g) => state.filled[g] !== undefined);
}

export interface LetterOutcome {
  result: PlaceResult;
  state: FrayState;
  /** For scheduling: the first miss of the word, and the completed word. Otherwise undefined. */
  event?: PlacementEvent;
}

/**
 * Try a tray letter in a gap. A letter fits any open gap whose letter matches (ignoring case),
 * so repeated letters are interchangeable. States are immutable.
 */
export function placeLetter(state: FrayState, tileId: string, gap: number): LetterOutcome {
  const tile = state.tray.find((t) => t.id === tileId);
  if (!tile) throw new Error(`placeLetter: unknown tile ${tileId}`);
  if (!state.plan.gaps.includes(gap)) throw new Error(`placeLetter: ${gap} is not a gap`);
  if (state.filled[gap] !== undefined) throw new Error(`placeLetter: gap ${gap} is already filled`);

  const { threadId, lang } = state.plan;
  if (tile.letter.toLowerCase() !== state.chars[gap].toLowerCase()) {
    const next = { ...state, misses: state.misses + 1 };
    const event: PlacementEvent | undefined =
      state.misses === 0 ? { threadId, lang, result: 'wrong', priorMisses: 0 } : undefined;
    return { result: 'wrong', state: next, event };
  }
  const next: FrayState = {
    ...state,
    filled: { ...state.filled, [gap]: tile.letter },
    tray: state.tray.filter((t) => t.id !== tileId),
  };
  const event: PlacementEvent | undefined = isFrayComplete(next)
    ? { threadId, lang, result: 'correct', priorMisses: state.misses }
    : undefined;
  return { result: 'correct', state: next, event };
}
