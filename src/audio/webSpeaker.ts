import type { LangCode } from '../contracts/content';
import type { Speaker } from '../contracts/speaker';
import { language } from '../lang/languages';

/** The subset of `speechSynthesis` we use (lets tests inject a fake). */
export type SpeechLike = Pick<SpeechSynthesis, 'getVoices' | 'speak' | 'cancel'> & {
  addEventListener?(type: 'voiceschanged', listener: () => void): void;
  removeEventListener?(type: 'voiceschanged', listener: () => void): void;
};
/** Voice language prefixes accepted for each of our codes, best first. */
const ALIASES: Partial<Record<LangCode, string[]>> = { nb: ['nb', 'no', 'nn'] };

type UtteranceCtor = new (text: string) => SpeechSynthesisUtterance;

const primary = (tag: string) => tag.toLowerCase().split(/[-_]/)[0];
const region = (tag: string) => tag.toLowerCase().replace('_', '-');

/**
 * Best voice for a language: earliest alias first (nb, then no, then nn),
 * then local over network voices, then an exact region match with our tag.
 */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], lang: LangCode): SpeechSynthesisVoice | undefined {
  const accepted = ALIASES[lang] ?? [lang];
  const wanted = region(language(lang).bcp47);
  const score = (v: SpeechSynthesisVoice) =>
    accepted.indexOf(primary(v.lang)) * 4 + (v.localService ? 0 : 2) + (region(v.lang) === wanted ? 0 : 1);
  return voices
    .filter((v) => accepted.includes(primary(v.lang)))
    .reduce<SpeechSynthesisVoice | undefined>((best, v) => (!best || score(v) < score(best) ? v : best), undefined);
}

/** Call `onChange` whenever the device's voice list changes (voices often load late). Returns an unsubscribe. */
export function watchVoices(synth: SpeechLike | undefined, onChange: () => void): () => void {
  if (!synth?.addEventListener) return () => {};
  synth.addEventListener('voiceschanged', onChange);
  return () => synth.removeEventListener?.('voiceschanged', onChange);
}

/**
 * Web Speech API speaker. Never throws: if speech or a matching voice is missing,
 * speaking resolves immediately and silently.
 * iOS only allows speech after a user gesture, so the first gesture on `gestureTarget`
 * plays a silent utterance to unlock it.
 */
export function createWebSpeaker(
  synth: SpeechLike | undefined = globalThis.speechSynthesis,
  Utterance: UtteranceCtor | undefined = globalThis.SpeechSynthesisUtterance,
  gestureTarget: EventTarget | undefined = globalThis.document,
): Speaker {
  const voices = () => synth?.getVoices() ?? [];
  const voiceFor = (lang: LangCode) => pickVoice(voices(), lang);

  if (synth && Utterance && gestureTarget) {
    const events = ['pointerdown', 'keydown', 'touchend'];
    const unlock = () => {
      events.forEach((e) => gestureTarget.removeEventListener(e, unlock));
      try {
        synth.speak(new Utterance(''));
      } catch {
        // speech refused: speaking will stay silent, which is the documented fallback
      }
    };
    events.forEach((e) => gestureTarget.addEventListener(e, unlock));
  }

  return {
    available: (lang) => voiceFor(lang) !== undefined,
    speak(lang, text) {
      const voice = voiceFor(lang);
      // Chrome/Android report no voices until `voiceschanged`; then let the engine pick by tag.
      const voicesLoaded = voices().length > 0;
      if (!synth || !Utterance || (voicesLoaded && !voice)) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const u = new Utterance(text);
        u.lang = language(lang).bcp47;
        if (voice) u.voice = voice;
        u.onend = () => resolve();
        u.onerror = () => resolve();
        synth.speak(u);
      });
    },
  };
}
