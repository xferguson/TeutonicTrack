import { signal } from '@preact/signals';
import type { AppEvents, EventBus, GameRoundCompleteEvent } from '../app/events';
import type { LangCode } from '../contracts/content';
import { getDB } from '../storage';
import { addGameResult, parseGameRows, type GameRow } from './gameRows';
import { addWeave, parseTapestry, type TapestryRow } from './rows';

const KEY = 'main';

/** The woven rows, in order. Updated in memory first, then saved. */
export const rows = signal<readonly TapestryRow[]>([]);
/** Game results, kept apart from the thread rows. Updated in memory first, then saved. */
export const gameRows = signal<readonly GameRow[]>([]);
/** True once the stored tapestry has been read (or failed to), so the screen doesn't flash "empty". */
export const loaded = signal(false);
/** Why the stored tapestry could not be used; while set, nothing is saved over it. */
export const loadError = signal<string | null>(null);
/** True while the latest save has failed. */
export const saveError = signal(false);

/** Rows woven before the load finished; replayed on top of the stored rows. */
let early: { threadId: string; langs: LangCode[] }[] = [];
let earlyGames: GameRoundCompleteEvent[] = [];
let queue: Promise<unknown> = Promise.resolve();

async function load(): Promise<void> {
  try {
    const raw = await (await getDB()).get('tapestry', KEY);
    const stored = parseTapestry(raw);
    const storedGames = parseGameRows((raw as { gameRows?: unknown } | undefined)?.gameRows);
    if (stored === null || storedGames === null) loadError.value = 'The saved tapestry is not in a form this version understands.';
    else {
      rows.value = early.reduce((acc, w) => addWeave(acc, w.threadId, w.langs), stored);
      gameRows.value = earlyGames.reduce(addGameResult, storedGames);
    }
  } catch (err) {
    console.error('Could not load tapestry', err);
    loadError.value = String(err);
  } finally {
    early = [];
    earlyGames = [];
    loaded.value = true;
  }
}

function save() {
  // saves wait for the load and then run one at a time, each writing the latest rows
  queue = queue
    .then(async () => {
      if (loadError.value) return; // never overwrite data we could not read
      await (await getDB()).put('tapestry', { rows: rows.value, gameRows: gameRows.value }, KEY);
      saveError.value = false;
    })
    .catch((err) => {
      console.error('Could not save tapestry', err);
      saveError.value = true;
    });
}

/**
 * Load the stored tapestry, weave a row whenever a round completes, and record each game result in its own rows.
 * `langs` says which languages the finished round used. Returns an unsubscribe function.
 */
export function startTapestry(bus: Pick<EventBus<AppEvents>, 'on'>, langs: () => readonly LangCode[]): () => void {
  queue = load().then(() => undefined);
  const offRound = bus.on('roundComplete', ({ threadId }) => {
    const used = [...langs()];
    if (!loaded.value) early.push({ threadId, langs: used });
    rows.value = addWeave(rows.value, threadId, used);
    save();
  });
  const offGame = bus.on('gameRoundComplete', (e) => {
    if (!loaded.value) earlyGames.push(e);
    gameRows.value = addGameResult(gameRows.value, e);
    save();
  });
  return () => {
    offRound();
    offGame();
  };
}

export function resetTapestryForTests(): void {
  rows.value = [];
  gameRows.value = [];
  loaded.value = false;
  loadError.value = null;
  saveError.value = false;
  early = [];
  earlyGames = [];
  queue = Promise.resolve();
}
