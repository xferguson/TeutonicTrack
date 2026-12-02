import { GAMES, type GameName, type GameRoundCompleteEvent } from '../app/events';

/** What the learner has done in one game on one id. Kept apart from thread rows, which are for real threads. */
export interface GameRow {
  game: GameName;
  id: string;
  /** How many rounds were finished. */
  plays: number;
  /** How many of them were right. */
  correct: number;
}

/** Record one finished game round: adds the row, or updates the existing one (keeping its place). Pure. */
export function addGameResult(rows: readonly GameRow[], e: GameRoundCompleteEvent): GameRow[] {
  const found = rows.some((r) => r.game === e.game && r.id === e.id);
  const hit = e.correct ? 1 : 0;
  if (!found) return [...rows, { game: e.game, id: e.id, plays: 1, correct: hit }];
  return rows.map((r) => (r.game === e.game && r.id === e.id ? { ...r, plays: r.plays + 1, correct: r.correct + hit } : r));
}

function parseGameRow(raw: unknown): GameRow | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { game, id, plays, correct } = raw as Record<string, unknown>;
  if (!GAMES.includes(game as GameName) || typeof id !== 'string' || id === '') return null;
  if (!Number.isInteger(plays) || !Number.isInteger(correct)) return null;
  if ((plays as number) < 1 || (correct as number) < 0 || (correct as number) > (plays as number)) return null;
  return { game: game as GameName, id, plays: plays as number, correct: correct as number };
}

/**
 * Validate stored game rows. Undefined (nothing stored) is no rows; a value that is not a list is null.
 * Invalid or duplicate rows are dropped, the first duplicate wins.
 */
export function parseGameRows(raw: unknown): GameRow[] | null {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) return null;
  const seen = new Set<string>();
  const out: GameRow[] = [];
  for (const item of raw) {
    const row = parseGameRow(item);
    if (!row) continue;
    const key = `${row.game}:${row.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}
