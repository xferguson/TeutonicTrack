import type { LangCode } from './language';

export type SpeakResult = 'spoken' | 'no-voice' | 'muted' | 'unsupported';

/** Text-to-speech. Missing voices are reported, never thrown. */
export interface Speaker {
  /** Call from a user gesture (iOS needs the first utterance unlocked). */
  unlock(): void;
  speak(text: string, lang: LangCode): Promise<SpeakResult>;
  /** Which languages have a usable voice on this device. Waits for voiceschanged. */
  availability(): Promise<Record<LangCode, boolean>>;
  stop(): void;
}
