import { signal, type Signal } from '@preact/signals';
import { events, type GameName } from '../app/events';
import { getDB } from '../storage';
import { applyAnswer, parseProgress, type DriftProgress } from './round';

export interface ProgressStore {
  /** Seen and correct counts per id. Updated in memory first, then saved. */
  progress: Signal<DriftProgress>;
  /** True once the stored progress has been read (or failed to), so the screen doesn't start from nothing. */
  loaded: Signal<boolean>;
  /** Why the stored progress could not be used; while set, nothing is saved over it. */
  loadError: Signal<string | null>;
  /** True while the latest save has failed. */
  saveError: Signal<boolean>;
  /** Read the stored progress once per session; later calls return the same promise. */
  load(): Promise<void>;
  /** Record one answer and save it. Call once per round. Emits `gameRoundComplete`, never `roundComplete`. */
  answer(id: string, correct: boolean): void;
  resetForTests(): void;
}

/**
 * Progress for one game, kept under `key` in the `drift` store.
 * A slow load never overwrites newer answers, saves run one at a time, and unreadable stored data is never overwritten.
 */
export function createProgressStore(key: string, game: GameName): ProgressStore {
  const progress = signal<DriftProgress>({});
  const loaded = signal(false);
  const loadError = signal<string | null>(null);
  const saveError = signal(false);

  /** Answers given before the load finished; replayed on top of the stored progress. */
  let early: { id: string; correct: boolean }[] = [];
  let queue: Promise<unknown> = Promise.resolve();
  let loading: Promise<void> | null = null;

  const replay = (base: DriftProgress) => early.reduce((acc, a) => applyAnswer(acc, a.id, a.correct), base);

  async function read(): Promise<void> {
    try {
      const raw = await (await getDB()).get('drift', key);
      if (raw === undefined) progress.value = replay({});
      else {
        const stored = parseProgress(raw);
        if (stored === null) loadError.value = 'The saved progress is not in a form this version understands.';
        else progress.value = replay(stored);
      }
    } catch (err) {
      console.error(`Could not load drift progress (${key})`, err);
      loadError.value = String(err);
    } finally {
      early = [];
      loaded.value = true;
    }
  }

  function save() {
    queue = queue
      .then(async () => {
        if (loadError.value) return; // never overwrite data we could not read
        await (await getDB()).put('drift', progress.value, key);
        saveError.value = false;
      })
      .catch((err) => {
        console.error(`Could not save drift progress (${key})`, err);
        saveError.value = true;
      });
  }

  return {
    progress,
    loaded,
    loadError,
    saveError,
    load() {
      if (!loading) {
        loading = read();
        queue = loading; // saves wait for the load
      }
      return loading;
    },
    answer(id, correct) {
      if (!loaded.value) early.push({ id, correct });
      progress.value = applyAnswer(progress.value, id, correct);
      save();
      events.emit('gameRoundComplete', { game, id, correct });
    },
    resetForTests() {
      progress.value = {};
      loaded.value = false;
      loadError.value = null;
      saveError.value = false;
      early = [];
      loading = null;
      queue = Promise.resolve();
    },
  };
}
