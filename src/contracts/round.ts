import type { LangCode, Thread } from './content';

/** A word tile waiting in the tray. */
export interface Tile {
  id: string;
  lang: LangCode;
  text: string;
}

/** A polygon corner: one per active language. English is pre-filled as the clue. */
export interface Corner {
  lang: LangCode;
  /** Text placed at this corner, or null while empty. */
  placed: string | null;
}

export interface RoundState {
  thread: Thread;
  corners: Corner[];
  /** Tiles still in the tray. */
  tray: Tile[];
  /** Wrong placements per tile id (drives hints). */
  misses: Record<string, number>;
}

export type PlaceResult = 'correct' | 'wrong';

/** Placement outcome reported to scheduling and UI. */
export interface PlacementEvent {
  threadId: string;
  lang: LangCode;
  result: PlaceResult;
  /** Misses on this tile before this placement. */
  priorMisses: number;
}
