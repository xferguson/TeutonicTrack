import { useEffect, useState } from 'preact/hooks';
import type { LangCode } from '../contracts/content';
import { pickVoice, watchVoices, type SpeechLike } from './webSpeaker';

/** How long to wait for the first `voiceschanged` before believing the voice list is final. */
export const VOICE_WAIT_MS = 1500;

export type VoiceStatus = 'checking' | 'available' | 'missing';

/** Whether this device has a voice for `lang`. */
export function hasVoice(synth: SpeechLike | undefined, lang: LangCode): boolean {
  return pickVoice(synth?.getVoices() ?? [], lang) !== undefined;
}

/** The status to show for `lang`: "checking" until the voice list has had time to load. */
export function voiceStatus(synth: SpeechLike | undefined, lang: LangCode, ready: boolean): VoiceStatus {
  if (!ready) return 'checking';
  return hasVoice(synth, lang) ? 'available' : 'missing';
}

/**
 * Calls `onReady` once voices are known: at once if there is no engine or voices are listed,
 * else on the first `voiceschanged` or after `VOICE_WAIT_MS`. Returns a disposer.
 */
export function watchVoiceReadiness(synth: SpeechLike | undefined, onReady: () => void, waitMs = VOICE_WAIT_MS): () => void {
  if (!synth || synth.getVoices().length > 0) {
    onReady();
    return () => {};
  }
  let stopWatching = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  const done = () => {
    stopWatching();
    clearTimeout(timer);
    onReady();
  };
  stopWatching = watchVoices(synth, done);
  timer = setTimeout(done, waitMs);
  return () => {
    stopWatching();
    clearTimeout(timer);
  };
}

/** Live voice availability for the UI; re-renders when voices load late. */
export function useVoiceAvailability(synth: SpeechLike | undefined = globalThis.speechSynthesis) {
  const [, bump] = useState(0);
  useEffect(() => watchVoices(synth, () => bump((n) => n + 1)), [synth]);
  return (lang: LangCode) => hasVoice(synth, lang);
}

/** Like `useVoiceAvailability`, but says "checking" until the first `voiceschanged` or a short timeout. */
export function useVoiceStatus(synth: SpeechLike | undefined = globalThis.speechSynthesis) {
  const [ready, setReady] = useState(false);
  useVoiceAvailability(synth); // re-render when voices change
  useEffect(() => watchVoiceReadiness(synth, () => setReady(true)), [synth]);
  return (lang: LangCode): VoiceStatus => voiceStatus(synth, lang, ready);
}
