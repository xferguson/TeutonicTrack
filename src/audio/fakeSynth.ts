import { vi } from 'vitest';

export interface FakeVoice {
  lang: string;
  name?: string;
  localService?: boolean;
}

/** Fake `speechSynthesis` that models late-loading voices: empty until `loadVoices()` fires `voiceschanged`. */
export function fakeSynth(voices: FakeVoice[], opts: { late?: boolean } = {}) {
  const spoken: { text: string; lang: string; voice: string | undefined }[] = [];
  const listeners = new Set<() => void>();
  let loaded = !opts.late;
  return {
    spoken,
    getVoices: () =>
      loaded ? voices.map((v) => ({ localService: true, name: v.lang, ...v }) as SpeechSynthesisVoice) : [],
    speak: (u: SpeechSynthesisUtterance) => {
      spoken.push({ text: u.text, lang: u.lang, voice: u.voice?.name });
      u.onend?.(new Event('end') as SpeechSynthesisEvent);
    },
    cancel: vi.fn(),
    addEventListener: (_: 'voiceschanged', l: () => void) => void listeners.add(l),
    removeEventListener: (_: 'voiceschanged', l: () => void) => void listeners.delete(l),
    loadVoices() {
      loaded = true;
      listeners.forEach((l) => l());
    },
    listenerCount: () => listeners.size,
  };
}

export class FakeUtterance {
  lang = '';
  voice: SpeechSynthesisVoice | null = null;
  onend: ((e: Event) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  constructor(public text: string) {}
}
