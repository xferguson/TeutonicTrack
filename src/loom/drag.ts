/** Pixels a pointer must travel before a press counts as a drag rather than a tap. */
export const DRAG_THRESHOLD = 8;

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A drop zone identified by a string key (a language code in the Loom, a gap index in the Fray). */
export interface DropTarget<K extends string = string> {
  lang: K;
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

export interface DragResult<K extends string = string> {
  tileId: string;
  moved: boolean;
  /** The corner dropped on, or null for a tap or a drop outside every corner. */
  lang: K | null;
}

export function cornerAt<K extends string>(targets: DropTarget<K>[], x: number, y: number): K | null {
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
export function finishDrag<K extends string>(state: DragState, e: PointerPoint, targets: DropTarget<K>[]): DragResult<K> | null {
  if (e.pointerId !== state.pointerId) return null;
  const moved = state.moved || Math.hypot(e.x - state.startX, e.y - state.startY) >= DRAG_THRESHOLD;
  return { tileId: state.tileId, moved, lang: moved ? cornerAt(targets, e.x, e.y) : null };
}
