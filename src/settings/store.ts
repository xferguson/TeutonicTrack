import { signal } from '@preact/signals';
import type { LangCode } from '../contracts/content';
import { LANGUAGES } from '../lang/languages';
import { getSetting, setSetting } from '../storage';

const DEFAULT_LANGS: LangCode[] = ['de', 'nl'];

/** Languages the learner can switch on, in display order. English is always present as the clue. */
const TOGGLEABLE: LangCode[] = LANGUAGES.map((l) => l.code).filter((c) => c !== 'en');

/** Sound is off until the learner turns it on (design direction). */
export const soundOn = signal(false);

/** Non-English languages shown on the Loom, in display order. Never empty. */
export const activeLangs = signal<LangCode[]>(DEFAULT_LANGS);

/** Settings the user has changed, so a slow initial load can't overwrite their choice. */
const userChanged = new Set<string>();

/** A stored language list, cleaned up into display order; null if it isn't usable. */
function normaliseLangs(value: unknown): LangCode[] | null {
  if (!Array.isArray(value)) return null;
  const langs = TOGGLEABLE.filter((c) => value.includes(c));
  return langs.length > 0 ? langs : null;
}

export async function loadSettings(): Promise<void> {
  const [sound, langs] = await Promise.all([getSetting('soundOn', false), getSetting<unknown>('activeLangs', null)]);
  if (!userChanged.has('soundOn')) soundOn.value = sound;
  if (!userChanged.has('activeLangs')) activeLangs.value = normaliseLangs(langs) ?? DEFAULT_LANGS;
}

/** Optimistically set a signal and persist it; on failure revert, log and return false. */
async function save<T>(key: string, sig: { value: T }, value: T): Promise<boolean> {
  userChanged.add(key);
  const previous = sig.value;
  sig.value = value;
  try {
    await setSetting(key, value);
    return true;
  } catch (err) {
    console.error(`Could not save setting ${key}`, err);
    sig.value = previous;
    return false;
  }
}

/** Change and persist the sound setting. Returns false (and reverts) if saving failed. */
export function setSoundOn(on: boolean): Promise<boolean> {
  return save('soundOn', soundOn, on);
}

/**
 * Switch one language on or off and persist the choice.
 * Returns false without changing anything for English or for switching off the last language,
 * and false (after reverting) if saving failed.
 */
export async function setLanguageActive(code: LangCode, on: boolean): Promise<boolean> {
  if (!TOGGLEABLE.includes(code)) return false;
  const current = activeLangs.value;
  const next = TOGGLEABLE.filter((c) => (c === code ? on : current.includes(c)));
  if (next.length === 0) return false;
  return save('activeLangs', activeLangs, next);
}

export function resetSettingsForTests(): void {
  userChanged.clear();
  soundOn.value = false;
  activeLangs.value = DEFAULT_LANGS;
}
