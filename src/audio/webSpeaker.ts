import type { LangCode } from '../contracts/content';
import type { Speaker } from '../contracts/speaker';
import { language } from '../lang/languages';

/** The subset of `speechSynthesis` we use (lets tests inject a fake). */
export type SpeechLike = Pick<SpeechSynthesis, 'getVoices' | 'speak' | 'cancel'>;
/** Voice language prefixes accepted for each of our codes. */
const ALIASES: Partial<Record<LangCode, string[]>> = { nb: ['nb', 'no'] };

type UtteranceCtor = new (text: string) => SpeechSynthesisUtterance;

/**
 * Minimal Web Speech API speaker. Never throws: if speech or a matching voice is missing,
 * speaking resolves immediately and silently. (Voice choice and fallbacks are refined in I7.)
 */
export function createWebSpeaker(
  synth: SpeechLike | undefined = globalThis.speechSynthesis,
  Utterance: UtteranceCtor | undefined = globalThis.SpeechSynthesisUtterance,
): Speaker {
  const voices = () => synth?.getVoices() ?? [];
  const voiceFor = (lang: LangCode) => {
    const accepted = ALIASES[lang] ?? [lang];
    return voices().find((v) => accepted.includes(v.lang.toLowerCase().split(/[-_]/)[0]));
  };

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
