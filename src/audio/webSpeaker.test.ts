import { describe, expect, it, vi } from 'vitest';
import { createWebSpeaker, type SpeechLike } from './webSpeaker';

type FakeSynth = SpeechLike & { spoken: { text: string; lang: string }[]; voicesLoaded: boolean };

function fakeSynth(voiceLangs: string[]): FakeSynth {
  const spoken: { text: string; lang: string }[] = [];
  const synth: FakeSynth = {
    spoken,
    voicesLoaded: true,
    getVoices: () => (synth.voicesLoaded ? voiceLangs.map((lang) => ({ lang }) as SpeechSynthesisVoice) : []),
    speak: (u: SpeechSynthesisUtterance) => {
      spoken.push({ text: u.text, lang: u.lang });
      u.onend?.(new Event('end') as SpeechSynthesisEvent);
    },
    cancel: vi.fn(),
  };
  return synth;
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
    const synth = fakeSynth(['de-DE']);
    await createWebSpeaker(synth, FakeUtterance as never).speak('is', 'hús');
    expect(synth.spoken).toEqual([]);
    const none = createWebSpeaker(undefined, undefined);
    expect(none.available('de')).toBe(false);
    await expect(none.speak('de', 'Haus')).resolves.toBeUndefined();
  });

  it('matches Norwegian voices reported as no or nb', () => {
    expect(createWebSpeaker(fakeSynth(['no-NO']), FakeUtterance as never).available('nb')).toBe(true);
    expect(createWebSpeaker(fakeSynth(['nb_NO']), FakeUtterance as never).available('nb')).toBe(true);
  });

  it('still speaks by language tag before voices have loaded', async () => {
    const synth = fakeSynth([]);
    synth.voicesLoaded = false;
    await createWebSpeaker(synth, FakeUtterance as never).speak('de', 'Haus');
    expect(synth.spoken).toEqual([{ text: 'Haus', lang: 'de-DE' }]);
  });
});
