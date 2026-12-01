import { describe, expect, it } from 'vitest';
import { polygonCorners } from './geometry';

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
