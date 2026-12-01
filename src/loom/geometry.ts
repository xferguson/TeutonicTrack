export interface Point {
  x: number;
  y: number;
}

/**
 * Corners of a regular n-gon centred on the origin, first corner at the top,
 * going clockwise (screen coordinates: y grows downward).
 */
export function polygonCorners(n: number, radius: number): Point[] {
  if (!Number.isInteger(n) || n < 2) throw new Error(`polygonCorners: need at least 2 corners, got ${n}`);
  return Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: radius * Math.cos(angle), y: radius * Math.sin(angle) };
  });
}
