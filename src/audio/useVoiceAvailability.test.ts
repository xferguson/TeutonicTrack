import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSynth } from './fakeSynth';
import { voiceStatus, watchVoiceReadiness, VOICE_WAIT_MS } from './useVoiceAvailability';

describe('voiceStatus', () => {
  it('reads "checking" until voices are ready, then the real status', () => {
    const synth = fakeSynth([{ lang: 'de-DE' }], { late: true });
    expect(voiceStatus(synth, 'de', false)).toBe('checking');
    synth.loadVoices();
    expect(voiceStatus(synth, 'de', true)).toBe('available');
    expect(voiceStatus(synth, 'nl', true)).toBe('missing');
  });
});

describe('watchVoiceReadiness', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('is ready at once when there is no speech engine', () => {
    const ready = vi.fn();
    watchVoiceReadiness(undefined, ready);
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('is ready at once when voices are already listed', () => {
    const ready = vi.fn();
    watchVoiceReadiness(fakeSynth([{ lang: 'de-DE' }]), ready);
    expect(ready).toHaveBeenCalledTimes(1);
  });

  it('waits for the first voiceschanged with late voices', () => {
    const synth = fakeSynth([{ lang: 'de-DE' }], { late: true });
    const ready = vi.fn();
    watchVoiceReadiness(synth, ready);
    expect(ready).not.toHaveBeenCalled();
    synth.loadVoices();
    expect(ready).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(VOICE_WAIT_MS * 2);
    expect(ready).toHaveBeenCalledTimes(1);
    expect(synth.listenerCount()).toBe(0);
  });

  it('gives up waiting after the timeout when voices never come', () => {
    const synth = fakeSynth([], { late: true });
    const ready = vi.fn();
    watchVoiceReadiness(synth, ready);
    vi.advanceTimersByTime(VOICE_WAIT_MS - 1);
    expect(ready).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(ready).toHaveBeenCalledTimes(1);
    expect(synth.listenerCount()).toBe(0);
  });

  it('stops everything when disposed', () => {
    const synth = fakeSynth([], { late: true });
    const ready = vi.fn();
    watchVoiceReadiness(synth, ready)();
    vi.advanceTimersByTime(VOICE_WAIT_MS);
    expect(ready).not.toHaveBeenCalled();
    expect(synth.listenerCount()).toBe(0);
  });
});
