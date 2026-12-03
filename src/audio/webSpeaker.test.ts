import { describe, expect, it } from 'vitest';
import { fakeSynth as fake, FakeUtterance } from './fakeSynth';
import { createWebSpeaker, pickVoice, watchVoices } from './webSpeaker';

describe('createWebSpeaker', () => {
  it('reports availability by language prefix', () => {
    const s = createWebSpeaker(fake([{ lang: 'de-DE' }, { lang: 'en-GB' }]), FakeUtterance as never);
    expect(s.available('de')).toBe(true);
    expect(s.available('en')).toBe(true);
    expect(s.available('is')).toBe(false);
  });

  it('speaks with the language BCP-47 tag and the chosen voice', async () => {
    const synth = fake([{ lang: 'nl-NL' }]);
    await createWebSpeaker(synth, FakeUtterance as never).speak('nl', 'huis');
    expect(synth.spoken).toEqual([{ text: 'huis', lang: 'nl-NL', voice: 'nl-NL' }]);
  });

  it('is a silent no-op when the voice or speech engine is missing', async () => {
    const synth = fake([{ lang: 'de-DE' }]);
    await createWebSpeaker(synth, FakeUtterance as never).speak('is', 'hús');
    expect(synth.spoken).toEqual([]);
    const none = createWebSpeaker(undefined, undefined);
    expect(none.available('de')).toBe(false);
    await expect(none.speak('de', 'Haus')).resolves.toBeUndefined();
  });

  it('matches Norwegian voices reported as no or nb', () => {
    expect(createWebSpeaker(fake([{ lang: 'no-NO' }]), FakeUtterance as never).available('nb')).toBe(true);
    expect(createWebSpeaker(fake([{ lang: 'nb_NO' }]), FakeUtterance as never).available('nb')).toBe(true);
  });

  it('still speaks by language tag before voices have loaded', async () => {
    const synth = fake([{ lang: 'de-DE' }], { late: true });
    await createWebSpeaker(synth, FakeUtterance as never).speak('de', 'Haus');
    expect(synth.spoken).toEqual([{ text: 'Haus', lang: 'de-DE', voice: undefined }]);
  });

  it('falls back nb -> no -> nn, in that order of preference', () => {
    const nn = fake([{ lang: 'nn-NO', name: 'nn' }]);
    expect(createWebSpeaker(nn, FakeUtterance as never).available('nb')).toBe(true);
    const both = fake([
      { lang: 'nn-NO', name: 'nn' },
      { lang: 'no-NO', name: 'no' },
    ]);
    expect(pickVoice(both.getVoices(), 'nb')?.name).toBe('no');
    const all = fake([
      { lang: 'no-NO', name: 'no' },
      { lang: 'nb-NO', name: 'nb' },
    ]);
    expect(pickVoice(all.getVoices(), 'nb')?.name).toBe('nb');
  });

  it('prefers local voices, then an exact region match', () => {
    const v = fake([
      { lang: 'de-AT', name: 'remote-at', localService: false },
      { lang: 'de-AT', name: 'local-at' },
      { lang: 'de-DE', name: 'remote-de', localService: false },
    ]).getVoices();
    expect(pickVoice(v, 'de')?.name).toBe('local-at');
    const w = fake([
      { lang: 'de-AT', name: 'at' },
      { lang: 'de-DE', name: 'de' },
    ]).getVoices();
    expect(pickVoice(w, 'de')?.name).toBe('de');
  });

  it('picks up voices that load late (voiceschanged)', async () => {
    const synth = fake([{ lang: 'is-IS' }], { late: true });
    const s = createWebSpeaker(synth, FakeUtterance as never);
    expect(s.available('is')).toBe(false);
    synth.loadVoices();
    expect(s.available('is')).toBe(true);
    await s.speak('is', 'hús');
    expect(synth.spoken[0].voice).toBe('is-IS');
  });

  it('unlocks speech with a silent utterance on the first user gesture only', () => {
    const synth = fake([{ lang: 'de-DE' }]);
    const target = new EventTarget();
    createWebSpeaker(synth, FakeUtterance as never, target);
    expect(synth.spoken).toEqual([]);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('pointerdown'));
    expect(synth.spoken).toHaveLength(1);
    expect(synth.spoken[0].text).toBe('');
  });
});

describe('watchVoices', () => {
  it('notifies on voiceschanged and stops after unsubscribe', () => {
    const synth = fake([{ lang: 'de-DE' }], { late: true });
    let n = 0;
    const stop = watchVoices(synth, () => n++);
    synth.loadVoices();
    expect(n).toBe(1);
    stop();
    expect(synth.listenerCount()).toBe(0);
  });

  it('is a no-op without speech support or event support', () => {
    expect(() => watchVoices(undefined, () => {})()).not.toThrow();
    const bare = { getVoices: () => [], speak() {}, cancel() {} };
    expect(() => watchVoices(bare, () => {})()).not.toThrow();
  });
});
