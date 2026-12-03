import { describe, expect, it } from 'vitest';
import { fitCorners, polygonCorners, slotsOverlap, SLOT, wordScale, WORD_FIT_CHARS, type Point, type Size } from './geometry';

const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;

describe('polygonCorners', () => {
  it('puts the first corner at the top and goes clockwise', () => {
    const [first, second] = polygonCorners(4, 100);
    expect(close(first.x, 0) && close(first.y, -100)).toBe(true);
    expect(close(second.x, 100) && close(second.y, 0)).toBe(true);
  });

  it('returns n points on the circle for n = 2..8', () => {
    for (let n = 2; n <= 8; n++) {
      const pts = polygonCorners(n, 50);
      expect(pts).toHaveLength(n);
      for (const p of pts) expect(close(Math.hypot(p.x, p.y), 50)).toBe(true);
    }
  });

  it('rejects fewer than 2 corners', () => {
    expect(() => polygonCorners(1, 10)).toThrow();
  });
});

describe('slotsOverlap', () => {
  const slot: Size = { w: 20, h: 10 };

  it('detects boxes that share area', () => {
    expect(slotsOverlap({ x: 0, y: 0 }, { x: 19, y: 9 }, slot)).toBe(true);
  });

  it('treats boxes apart on either axis as separate', () => {
    expect(slotsOverlap({ x: 0, y: 0 }, { x: 20, y: 0 }, slot)).toBe(false);
    expect(slotsOverlap({ x: 0, y: 0 }, { x: 0, y: 10 }, slot)).toBe(false);
  });
});

/** Every slot lies inside the 100×100 board centred on the origin, and no two slots overlap. */
function assertUsable(points: Point[], slot: Size) {
  for (const p of points) {
    expect(Math.abs(p.x) + slot.w / 2).toBeLessThanOrEqual(50 + 1e-9);
    expect(Math.abs(p.y) + slot.h / 2).toBeLessThanOrEqual(50 + 1e-9);
  }
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) expect(slotsOverlap(points[i], points[j], slot)).toBe(false);
}

describe('fitCorners', () => {
  it('keeps the app slot size inside the board without overlap for n = 2..8', () => {
    for (let n = 2; n <= 8; n++) {
      const { points } = fitCorners(n, SLOT);
      expect(points).toHaveLength(n);
      assertUsable(points, SLOT);
    }
  });

  it('places n = 2 as two facing sides: English on top, the other below', () => {
    const [en, other] = fitCorners(2, SLOT).points;
    expect(close(en.x, 0) && en.y < 0).toBe(true);
    expect(close(other.x, 0) && other.y > 0).toBe(true);
  });

  it('spreads corners as far apart as the board allows', () => {
    const { radius, points } = fitCorners(4, { w: 20, h: 10 });
    // the left and right corners bind: 50 - 20/2
    expect(close(radius, 40)).toBe(true);
    expect(close(points[1].x, 40)).toBe(true);
  });

  it('throws when slots are too big to fit without overlap', () => {
    expect(() => fitCorners(8, { w: 60, h: 40 })).toThrow();
  });

  it('works for other slot sizes', () => {
    const slot = { w: 20, h: 14 };
    for (let n = 2; n <= 8; n++) assertUsable(fitCorners(n, slot).points, slot);
  });
});

describe('wordScale', () => {
  it('leaves short words at full size', () => {
    expect(wordScale('hus')).toBe(1);
    expect(wordScale('x'.repeat(WORD_FIT_CHARS))).toBe(1);
  });

  it('shrinks long words in proportion so they fit the slot', () => {
    expect(wordScale('ziekenhuis')).toBeCloseTo(WORD_FIT_CHARS / 10);
    expect(wordScale('Wasserstoff')).toBeCloseTo(WORD_FIT_CHARS / 11);
    expect(wordScale('Wasserstoff') * 11).toBeLessThanOrEqual(WORD_FIT_CHARS + 1e-9);
  });

  it('counts accented letters once', () => {
    expect(wordScale('hús')).toBe(1);
    expect(wordScale('sjúkrahúsið')).toBeCloseTo(WORD_FIT_CHARS / 11);
  });

  it('never shrinks below half size; longer words wrap instead', () => {
    expect(wordScale('Krankenhausaufenthaltsdauer')).toBe(0.5);
  });
});
