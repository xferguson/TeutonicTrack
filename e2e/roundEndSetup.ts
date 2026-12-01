import type { Page } from '@playwright/test';
import { injectFields, OPENING_THREAD_MARKER } from './injectFields';

declare global {
  interface Window {
    __spoken: string[];
  }
}

/**
 * Replace speechSynthesis with a fake whose voices are loaded from the start.
 * With `slow`, each utterance takes 200ms to finish, so speech can be interrupted.
 */
export async function fakeSpeech(page: Page, voiceLangs: string[], opts: { slow?: boolean } = {}) {
  await page.addInitScript(
    ({ langs, slow }) => {
      const w = window as unknown as Record<string, unknown>;
      w.__spoken = [] as string[];
      const synth = {
        getVoices: () => langs.map((lang) => ({ lang, name: lang, localService: true })),
        speak: (u: { text: string; onend?: () => void }) => {
          if (u.text) (w.__spoken as string[]).push(u.text);
          if (slow && u.text) setTimeout(() => u.onend?.(), 200);
          else u.onend?.();
        },
        cancel: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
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
    { langs: voiceLangs, slow: opts.slow ?? false },
  );
}

/**
 * Add fields to the opening sample thread ("and") by rewriting the bundled content,
 * since the shipped sample threads carry no why text or rule tags yet.
 * Needs `test.use({ serviceWorkers: 'block' })`, so the rewritten bundle is what runs.
 */
export async function tagOpeningThread(page: Page, fields: string) {
  let applied = 0;
  await page.route('**/assets/*.js', async (route) => {
    const res = await route.fetch();
    const source = await res.text();
    const tagged = source.includes(OPENING_THREAD_MARKER);
    if (tagged) applied++;
    await route.fulfill({ response: res, body: tagged ? injectFields(source, fields) : source });
  });
  return {
    /** Call after page.goto: fails loudly if no script had the thread to tag. */
    assertApplied() {
      if (applied === 0)
        throw new Error(`tagOpeningThread: bundle format changed, no script contained ${OPENING_THREAD_MARKER}`);
    },
  };
}
