import type { LangCode } from './language';
import type { Thread } from './thread';

export interface Point { x: number; y: number }

/** Corner positions for N = 2–8 corners inside a width × height box, corner 0 at the top. */
export type CornerLayout = (n: number, width: number, height: number) => Point[];

export interface Tile {
  id: string;
  lang: LangCode;
  text: string;
  /** Sound-rule ids to glint on a correct drop. */
  rules: string[];
}

/** One round = one thread. English is the pre-placed clue. */
export interface Round {
  threadId: string;
  gloss: string;
  clue: Tile;
  /** Corner order, English first. */
  corners: LangCode[];
  /** Shuffled jumble of the non-English tiles. */
  tiles: Tile[];
}

export type DropResult =
  | { kind: 'correct'; tile: Tile }
  | { kind: 'wrong'; misses: number; hint?: string };

/** Pure round logic (src/loom/round.ts). No UI, no I/O. */
export interface RoundLogic {
  /** Build a round for the active languages. Languages missing from the thread are skipped. */
  makeRound(thread: Thread, active: LangCode[], rand?: () => number): Round;
  /**
   * Judge dropping a tile on a corner. Identical forms in several languages fit either corner.
   * `misses` counts previous misses on this tile; a hint appears from the second miss.
   */
  judge(round: Round, tileId: string, corner: LangCode, misses: number): DropResult;
}
