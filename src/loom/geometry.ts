export interface Point {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
}

/**
 * Size of a corner slot in board units (the board is 100 × 100, centred on the origin).
 * The Loom sets each slot's CSS width and height from this, so layout maths and pixels agree.
 * On a 360 px phone the board is about 328 px, so a slot is about 79 × 56 px.
 */
export const SLOT: Size = { w: 24, h: 17 };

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

/** Characters that fit across a slot at full size (see `.corner .word` in style.css). */
export const WORD_FIT_CHARS = 8;

/**
 * Font scale for a word in a corner slot: 1 for short words, smaller for long ones so they fit
 * rather than being cut off. Never below 0.5; anything longer wraps.
 */
export function wordScale(text: string): number {
  const length = [...text.normalize('NFC')].length;
  return Math.max(0.5, Math.min(1, WORD_FIT_CHARS / length));
}

/** Whether two slots of the same size, centred on a and b, share any area. */
export function slotsOverlap(a: Point, b: Point, slot: Size): boolean {
  const eps = 1e-9;
  return Math.abs(a.x - b.x) < slot.w - eps && Math.abs(a.y - b.y) < slot.h - eps;
}

/**
 * Lay out n corner slots on the 100 × 100 board: the largest polygon whose slots stay inside the board.
 * Throws if that polygon is still too small to keep the slots apart.
 * n = 2 gives two facing sides, first (English) on top.
 */
export function fitCorners(n: number, slot: Size): { radius: number; points: Point[] } {
  const unit = polygonCorners(n, 1);
  const eps = 1e-12;
  // Largest radius that keeps every slot inside the board.
  let radius = Infinity;
  for (const p of unit) {
    if (Math.abs(p.x) > eps) radius = Math.min(radius, (50 - slot.w / 2) / Math.abs(p.x));
    if (Math.abs(p.y) > eps) radius = Math.min(radius, (50 - slot.h / 2) / Math.abs(p.y));
  }
  // Smallest radius that separates every pair of slots on at least one axis.
  let needed = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const dx = Math.abs(unit[i].x - unit[j].x);
      const dy = Math.abs(unit[i].y - unit[j].y);
      needed = Math.max(needed, Math.min(dx > eps ? slot.w / dx : Infinity, dy > eps ? slot.h / dy : Infinity));
    }
  if (needed > radius + 1e-9) throw new Error(`fitCorners: ${n} slots of ${slot.w}×${slot.h} do not fit`);
  return { radius, points: unit.map((p) => ({ x: p.x * radius, y: p.y * radius })) };
}
