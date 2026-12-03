import type { Page } from '@playwright/test';

declare global {
  interface Window {
    __spoken: string[];
    /** Present only with `lateVoices`: makes the voice list appear and fires `voiceschanged`. */
    __loadVoices?: () => void;
  }
}

export interface FakeSpeechOptions {
  /** Each non-empty utterance takes 200ms to finish, so speech can be interrupted. */
  slow?: boolean;
  /** getVoices() is empty until `window.__loadVoices()` fires `voiceschanged`. */
  lateVoices?: boolean;
  /** Also record empty (unlock) utterances in `window.__spoken`. */
  recordSilent?: boolean;
}

/** Replace speechSynthesis with a fake; spoken text is collected in `window.__spoken`. */
export async function fakeSpeech(page: Page, voiceLangs: string[], opts: FakeSpeechOptions = {}) {
  await page.addInitScript(
    ({ langs, slow, lateVoices, recordSilent }) => {
      const w = window as unknown as Record<string, unknown>;
      const target = new EventTarget();
      let loaded = !lateVoices;
      w.__spoken = [] as string[];
      if (lateVoices) {
        w.__loadVoices = () => {
          loaded = true;
          target.dispatchEvent(new Event('voiceschanged'));
        };
      }
      const synth = {
        getVoices: () => (loaded ? langs.map((lang) => ({ lang, name: lang, localService: true })) : []),
        speak: (u: { text: string; onend?: () => void }) => {
          if (u.text || recordSilent) (w.__spoken as string[]).push(u.text);
          if (slow && u.text) setTimeout(() => u.onend?.(), 200);
          else u.onend?.();
        },
        cancel: () => {},
        addEventListener: target.addEventListener.bind(target),
        removeEventListener: target.removeEventListener.bind(target),
      };
      Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
      w.SpeechSynthesisUtterance = class {
        lang = '';
        voice = null;
        onend: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor(public text: string) {}
      };
    },
    {
      langs: voiceLangs,
      slow: opts.slow ?? false,
      lateVoices: opts.lateVoices ?? false,
      recordSilent: opts.recordSilent ?? false,
    },
  );
}
