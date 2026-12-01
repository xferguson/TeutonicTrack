import { signal, type Signal } from '@preact/signals';
import type { LangCode } from '../contracts/content';
import { LANGUAGES } from '../lang/languages';
import { getSetting, setSetting } from '../storage';

const DEFAULT_LANGS: LangCode[] = ['de', 'nl'];

/** Languages the learner can switch on, in display order. English is always present as the clue. */
const TOGGLEABLE: LangCode[] = LANGUAGES.map((l) => l.code).filter((c) => c !== 'en');

/** A change to a setting's value; null means the change is not allowed from that value. */
type Change<T> = (value: T) => T | null;

/**
 * One persisted setting. The shown value is the last stored value with pending changes applied in order.
 * Saves run one at a time, each applying its change to the stored value, so a failed save drops only
 * its own change and storage always ends up matching what is shown.
 */
class Setting<T> {
  readonly value: Signal<T>;
  private stored: T;
  private pending: Change<T>[] = [];
  private queue: Promise<unknown> = Promise.resolve();
  /** True once a save succeeded, so a slow initial load can't overwrite the user's choice. */
  private saved = false;

  constructor(
    private readonly key: string,
    private readonly fallback: T,
    private readonly normalise: (raw: unknown) => T | null,
  ) {
    this.value = signal(fallback);
    this.stored = fallback;
  }

  private refresh() {
    this.value.value = this.pending.reduce((v, change) => change(v) ?? v, this.stored);
  }

  loaded(raw: unknown) {
    if (this.saved) return;
    this.stored = this.normalise(raw) ?? this.fallback;
    this.refresh();
  }

  /** Apply a change now and persist it. Resolves false if it isn't allowed or saving failed. */
  change(change: Change<T>): Promise<boolean> {
    if (change(this.value.value) === null) return Promise.resolve(false);
    this.pending.push(change);
    this.refresh();
    const result = this.queue.then(async () => {
      const next = change(this.stored);
      let ok = false;
      if (next !== null) {
        try {
          await setSetting(this.key, next);
          this.stored = next;
          this.saved = true;
          ok = true;
        } catch (err) {
          console.error(`Could not save setting ${this.key}`, err);
        }
      }
      this.pending.shift();
      this.refresh();
      return ok;
    });
    this.queue = result;
    return result;
  }

  reset() {
    this.stored = this.fallback;
    this.pending = [];
    this.queue = Promise.resolve();
    this.saved = false;
    this.refresh();
  }
}

const sound = new Setting<boolean>('soundOn', false, (raw) => (typeof raw === 'boolean' ? raw : null));

/** A stored language list, cleaned up into display order; null if it isn't usable. */
const languages = new Setting<LangCode[]>('activeLangs', DEFAULT_LANGS, (raw) => {
  if (!Array.isArray(raw)) return null;
  const langs = TOGGLEABLE.filter((c) => raw.includes(c));
  return langs.length > 0 ? langs : null;
});

const loomThread = new Setting<string | null>('loomThread', null, (raw) =>
  typeof raw === 'string' && raw !== '' ? raw : null,
);

/** Sound is off until the learner turns it on (design direction). */
export const soundOn = sound.value;

/** Non-English languages shown on the Loom, in display order. Never empty. */
export const activeLangs = languages.value;

/** True once loadSettings has finished (even if it failed), so screens don't start on defaults and then jump. */
export const settingsLoaded = signal(false);

export async function loadSettings(): Promise<void> {
  try {
    const [s, l, t] = await Promise.all([
      getSetting<unknown>('soundOn', null),
      getSetting<unknown>('activeLangs', null),
      getSetting<unknown>('loomThread', null),
    ]);
    sound.loaded(s);
    languages.loaded(l);
    loomThread.loaded(t);
  } finally {
    settingsLoaded.value = true;
  }
}

/** Change and persist the sound setting. Returns false (and reverts) if saving failed. */
export function setSoundOn(on: boolean): Promise<boolean> {
  return sound.change(() => on);
}

/**
 * Switch one language on or off and persist the choice.
 * Returns false without changing anything for English or for switching off the last language,
 * and false (after undoing just this toggle) if saving failed.
 */
export function setLanguageActive(code: LangCode, on: boolean): Promise<boolean> {
  if (!TOGGLEABLE.includes(code)) return Promise.resolve(false);
  return languages.change((current) => {
    const next = TOGGLEABLE.filter((c) => (c === code ? on : current.includes(c)));
    return next.length > 0 ? next : null;
  });
}

/** Id of the thread the Loom is on, so it keeps its place across remounts and reloads; null at the start. */
export const loomThreadId = loomThread.value;

/** Remember the thread the Loom is on. Returns false if saving failed. */
export function setLoomThread(id: string): Promise<boolean> {
  return loomThread.change(() => id);
}

export function resetSettingsForTests(): void {
  sound.reset();
  languages.reset();
  loomThread.reset();
  settingsLoaded.value = false;
}
