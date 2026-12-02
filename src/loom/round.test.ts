import { describe, expect, it } from 'vitest';
import type { Thread } from '../contracts/content';
import { createRound, isComplete, place } from './round';

const house: Thread = {
  id: 'house',
  tier: 'core',
  gloss: 'house',
  forms: { en: 'house', de: 'Haus', nl: 'huis', sv: 'hus', da: 'hus' },
};
const noShuffle = <T>(xs: T[]) => xs;

describe('createRound', () => {
  it('pre-fills English and puts other active languages in the tray', () => {
    const r = createRound(house, ['de', 'nl'], noShuffle);
    expect(r.corners).toEqual([
      { lang: 'en', placed: 'house' },
      { lang: 'de', placed: null },
      { lang: 'nl', placed: null },
    ]);
    expect(r.tray.map((t) => [t.lang, t.text])).toEqual([
      ['de', 'Haus'],
      ['nl', 'huis'],
    ]);
  });

  it('skips languages the thread has no form for', () => {
    const r = createRound(house, ['de', 'is'], noShuffle);
    expect(r.corners.map((c) => c.lang)).toEqual(['en', 'de']);
  });

  it('ignores English if passed as an active language', () => {
    const r = createRound(house, ['en', 'de'], noShuffle);
    expect(r.corners.map((c) => c.lang)).toEqual(['en', 'de']);
  });
});

describe('place', () => {
  it('accepts a tile on its own corner and removes it from the tray', () => {
    const r = createRound(house, ['de', 'nl'], noShuffle);
    const { result, round, event } = place(r, r.tray[0].id, 'de');
    expect(result).toBe('correct');
    expect(round.corners[1].placed).toBe('Haus');
    expect(round.tray).toHaveLength(1);
    expect(event).toEqual({ threadId: 'house', lang: 'de', result: 'correct', priorMisses: 0 });
  });

  it('rejects a wrong corner, keeps the tile and counts the miss', () => {
    const r = createRound(house, ['de', 'nl'], noShuffle);
    const tile = r.tray[0];
    const first = place(r, tile.id, 'nl');
    expect(first.result).toBe('wrong');
    expect(first.round.tray).toHaveLength(2);
    expect(first.round.misses[tile.id]).toBe(1);
    // scheduling credits the miss to the tile's own language
    expect(first.event.lang).toBe('de');
    const second = place(first.round, tile.id, 'de');
    expect(second.event.priorMisses).toBe(1);
  });

  it('accepts identical forms at any corner where they are correct', () => {
    const r = createRound(house, ['sv', 'da'], noShuffle);
    const svTile = r.tray.find((t) => t.lang === 'sv')!;
    const { result, round } = place(r, svTile.id, 'da');
    expect(result).toBe('correct');
    expect(round.corners.find((c) => c.lang === 'da')!.placed).toBe('hus');
    // the remaining "hus" tile now fits the Swedish corner
    expect(place(round, round.tray[0].id, 'sv').result).toBe('correct');
  });

  it('rejects placing on an already filled corner', () => {
    const r = createRound(house, ['sv', 'da'], noShuffle);
    const a = place(r, r.tray[0].id, 'sv').round;
    expect(place(a, a.tray[0].id, 'sv').result).toBe('wrong');
  });

  it('throws on unknown tiles or corners (programming errors)', () => {
    const r = createRound(house, ['de'], noShuffle);
    expect(() => place(r, 'nope', 'de')).toThrow(/tile/);
    expect(() => place(r, r.tray[0].id, 'is')).toThrow(/corner/);
  });
});

describe('isComplete', () => {
  it('is true once every corner is filled', () => {
    let r = createRound(house, ['de', 'nl'], noShuffle);
    expect(isComplete(r)).toBe(false);
    r = place(r, r.tray[0].id, 'de').round;
    r = place(r, r.tray[0].id, 'nl').round;
    expect(isComplete(r)).toBe(true);
  });
});
