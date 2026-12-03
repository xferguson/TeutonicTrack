import { describe, expect, it, vi } from 'vitest';
import { createEventBus, events } from './events';

type E = { a: number; b: string };

describe('event bus', () => {
  it('delivers typed payloads to subscribers and stops after unsubscribe', () => {
    const bus = createEventBus<E>();
    const fn = vi.fn();
    const off = bus.on('a', fn);
    bus.emit('a', 1);
    off();
    bus.emit('a', 2);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(1);
  });

  it('only notifies listeners of the emitted event', () => {
    const bus = createEventBus<E>();
    const fn = vi.fn();
    bus.on('b', fn);
    bus.emit('a', 1);
    expect(fn).not.toHaveBeenCalled();
  });

  it('exposes gameRoundComplete separately from roundComplete', () => {
    const round = vi.fn();
    const game = vi.fn();
    const off = [events.on('roundComplete', round), events.on('gameRoundComplete', game)];
    events.emit('gameRoundComplete', { game: 'forecast', id: 'x', correct: false });
    off.forEach((f) => f());
    expect(game).toHaveBeenCalledWith({ game: 'forecast', id: 'x', correct: false });
    expect(round).not.toHaveBeenCalled();
  });

  it('keeps delivering when a listener throws, and reports it', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const bus = createEventBus<E>();
    const fn = vi.fn();
    bus.on('a', () => {
      throw new Error('boom');
    });
    bus.on('a', fn);
    expect(() => bus.emit('a', 1)).not.toThrow();
    expect(fn).toHaveBeenCalled();
    expect(err).toHaveBeenCalled();
    err.mockRestore();
  });

  it('tolerates a listener unsubscribing during emit', () => {
    const bus = createEventBus<E>();
    const fn = vi.fn();
    const off = bus.on('a', () => off());
    bus.on('a', fn);
    bus.emit('a', 1);
    expect(fn).toHaveBeenCalled();
  });
});
