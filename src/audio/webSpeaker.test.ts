import { describe, expect, it, vi } from 'vitest';
import { createWebSpeaker, type SpeechLike } from './webSpeaker';

function fakeSynth(voiceLangs: string[]): SpeechLike & { spoken: { text: string; lang: string }[] } {
  const spoken: { text: string; lang: string }[] = [];
  return {
    spoken,
    getVoices: () => voiceLangs.map((lang) => ({ lang }) as SpeechSynthesisVoice),
    speak: (u: SpeechSynthesisUtterance) => {
      spoken.push({ text: u.text, lang: u.lang });
      u.onend?.(new Event('end') as SpeechSynthesisEvent);
    },
    cancel: vi.fn(),
  };
}
class FakeUtterance {
  lang = '';
  voice: SpeechSynthesisVoice | null = null;
  onend: ((e: Event) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  constructor(public text: string) {}
}

describe('createWebSpeaker', () => {
  it('reports availability by language prefix', () => {
    const s = createWebSpeaker(fakeSynth(['de-DE', 'en-GB']), FakeUtterance as never);
    expect(s.available('de')).toBe(true);
    expect(s.available('en')).toBe(true);
    expect(s.available('is')).toBe(false);
  });

  it('speaks with the language BCP-47 tag', async () => {
    const synth = fakeSynth(['nl-NL']);
    await createWebSpeaker(synth, FakeUtterance as never).speak('nl', 'huis');
    expect(synth.spoken).toEqual([{ text: 'huis', lang: 'nl-NL' }]);
  });

  it('is a silent no-op when the voice or speech engine is missing', async () => {
    const synth = fakeSynth([]);
    await createWebSpeaker(synth, FakeUtterance as never).speak('is', 'hús');
    expect(synth.spoken).toEqual([]);
    const none = createWebSpeaker(undefined, undefined);
    expect(none.available('de')).toBe(false);
    await expect(none.speak('de', 'Haus')).resolves.toBeUndefined();
  });
});
