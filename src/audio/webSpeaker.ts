import type { LangCode } from '../contracts/content';
import type { Speaker } from '../contracts/speaker';
import { language } from '../lang/languages';

/** The subset of `speechSynthesis` we use (lets tests inject a fake). */
export type SpeechLike = Pick<SpeechSynthesis, 'getVoices' | 'speak' | 'cancel'>;
type UtteranceCtor = new (text: string) => SpeechSynthesisUtterance;

/**
 * Minimal Web Speech API speaker. Never throws: if speech or a matching voice is missing,
 * speaking resolves immediately and silently. (Voice choice and fallbacks are refined in I7.)
 */
export function createWebSpeaker(
  synth: SpeechLike | undefined = globalThis.speechSynthesis,
  Utterance: UtteranceCtor | undefined = globalThis.SpeechSynthesisUtterance,
): Speaker {
  const voiceFor = (lang: LangCode) => {
    if (!synth) return undefined;
    const prefix = lang.toLowerCase();
    return synth.getVoices().find((v) => v.lang.toLowerCase().replace('_', '-').split('-')[0] === prefix);
  };

  return {
    available: (lang) => voiceFor(lang) !== undefined,
    speak(lang, text) {
      const voice = voiceFor(lang);
      if (!synth || !Utterance || !voice) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const u = new Utterance(text);
        u.lang = language(lang).bcp47;
        u.voice = voice;
        u.onend = () => resolve();
        u.onerror = () => resolve();
        synth.speak(u);
      });
    },
  };
}
