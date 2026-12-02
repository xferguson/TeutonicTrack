import type { LangCode } from './content';

/** Speaks text aloud. Implementations must never throw; unavailable speech is a silent no-op. */
export interface Speaker {
  /** Whether a voice is (believed to be) available for this language on this device. */
  available(lang: LangCode): boolean;
  /** Speak text in the given language. Resolves when finished, or immediately if unavailable. */
  speak(lang: LangCode, text: string): Promise<void>;
}
