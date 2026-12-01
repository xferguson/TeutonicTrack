import { useEffect, useState } from 'preact/hooks';
import type { LangCode } from '../contracts/content';
import { pickVoice, watchVoices, type SpeechLike } from './webSpeaker';

/** Whether this device has a voice for `lang`. */
export function hasVoice(synth: SpeechLike | undefined, lang: LangCode): boolean {
  return pickVoice(synth?.getVoices() ?? [], lang) !== undefined;
}

/** Live voice availability for the UI; re-renders when voices load late. */
export function useVoiceAvailability(synth: SpeechLike | undefined = globalThis.speechSynthesis) {
  const [, bump] = useState(0);
  useEffect(() => watchVoices(synth, () => bump((n) => n + 1)), [synth]);
  return (lang: LangCode) => hasVoice(synth, lang);
}
