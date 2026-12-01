import type { LangCode } from '../contracts/content';

/** Pixels a pointer must travel before a press counts as a drag rather than a tap. */
export const DRAG_THRESHOLD = 8;

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface DropTarget {
  lang: LangCode;
  rect: Rect;
}

export interface PointerPoint {
  pointerId: number;
  x: number;
  y: number;
}

export interface DragState {
  pointerId: number;
  tileId: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** True once the pointer has travelled past the threshold; stays true after. */
  moved: boolean;
}

export interface DragResult {
  tileId: string;
  moved: boolean;
  /** The corner dropped on, or null for a tap or a drop outside every corner. */
  lang: LangCode | null;
}

export function cornerAt(targets: DropTarget[], x: number, y: number): LangCode | null {
  const hit = targets.find((t) => x >= t.rect.left && x <= t.rect.right && y >= t.rect.top && y <= t.rect.bottom);
  return hit ? hit.lang : null;
}

/** Start a drag; while one is active, further pointers are ignored (returns the active state). */
export function beginDrag(current: DragState | null, tileId: string, e: PointerPoint): DragState {
  if (current) return current;
  return { pointerId: e.pointerId, tileId, startX: e.x, startY: e.y, x: e.x, y: e.y, moved: false };
}

export function moveDrag(state: DragState, e: PointerPoint): DragState {
  if (e.pointerId !== state.pointerId) return state;
  const moved = state.moved || Math.hypot(e.x - state.startX, e.y - state.startY) >= DRAG_THRESHOLD;
  return { ...state, x: e.x, y: e.y, moved };
}

/** Finish a drag; null when the release belongs to another pointer. */
export function finishDrag(state: DragState, e: PointerPoint, targets: DropTarget[]): DragResult | null {
  if (e.pointerId !== state.pointerId) return null;
  const moved = state.moved || Math.hypot(e.x - state.startX, e.y - state.startY) >= DRAG_THRESHOLD;
  return { tileId: state.tileId, moved, lang: moved ? cornerAt(targets, e.x, e.y) : null };
}
