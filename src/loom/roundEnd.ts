import type { LangCode, Thread } from '../contracts/content';
import type { Speaker } from '../contracts/speaker';

/** The part of a rule catalogue entry the round end needs. */
export interface RuleNote {
  id: string;
  title: string;
  why: string;
}
export interface RuleCatalogue {
  rules: RuleNote[];
}

/** One line of the "Why?" panel; `title` is set for rule notes. */
export interface WhyNote {
  title?: string;
  text: string;
}

/**
 * The thread's own why text, then one note per distinct tagged rule. Empty means no "Why?" chip.
 * Given `langs` (the languages in play), only the rules those languages' forms show are explained.
 */
export function whyNotes(thread: Thread, catalogue: RuleCatalogue, langs?: readonly LangCode[]): WhyNote[] {
  const notes: WhyNote[] = thread.why ? [{ text: thread.why }] : [];
  const shown = Object.entries(thread.rules ?? {}).filter(([lang]) => !langs || langs.includes(lang as LangCode));
  const ids = new Set(shown.flatMap(([, list]) => list ?? []));
  for (const id of ids) {
    const rule = catalogue.rules.find((r) => r.id === id);
    if (rule) notes.push({ title: rule.title, text: rule.why });
    else console.warn(`Thread "${thread.id}" is tagged with unknown rule "${id}"`);
  }
  return notes;
}

export interface SpokenWord {
  lang: LangCode;
  text: string;
}

/**
 * Speak the words one after another, in order. `stopped` is checked before each word,
 * so skipping (Next) takes effect between words. Languages with no voice are skipped
 * and reported in `silent`, so the screen can say so.
 */
export async function speakSet(
  speaker: Speaker,
  words: readonly SpokenWord[],
  stopped: () => boolean,
): Promise<{ silent: LangCode[] }> {
  const silent: LangCode[] = [];
  for (const { lang, text } of words) {
    if (stopped()) break;
    if (!speaker.available(lang)) {
      silent.push(lang);
      continue;
    }
    await speaker.speak(lang, text);
  }
  return { silent };
}
