import { describe, expect, it } from 'vitest';
import { beginDrag, cornerAt, DRAG_THRESHOLD, finishDrag, moveDrag, type DropTarget } from './drag';

const targets: DropTarget[] = [
  { lang: 'de', rect: { left: 0, top: 0, right: 100, bottom: 50 } },
  { lang: 'nl', rect: { left: 0, top: 100, right: 100, bottom: 150 } },
];
const at = (pointerId: number, x: number, y: number) => ({ pointerId, x, y });

describe('cornerAt', () => {
  it('finds the corner under the point, edges included', () => {
    expect(cornerAt(targets, 50, 25)).toBe('de');
    expect(cornerAt(targets, 100, 150)).toBe('nl');
  });
  it('is null outside every corner and with no corners', () => {
    expect(cornerAt(targets, 50, 75)).toBeNull();
    expect(cornerAt([], 1, 1)).toBeNull();
  });
});

describe('beginDrag', () => {
  it('starts unmoved at the pointer', () => {
    expect(beginDrag(null, 't1', at(1, 10, 20))).toEqual({
      pointerId: 1, tileId: 't1', startX: 10, startY: 20, x: 10, y: 20, moved: false,
    });
  });
  it('ignores a second pointer while one is dragging', () => {
    const first = beginDrag(null, 't1', at(1, 0, 0));
    expect(beginDrag(first, 't2', at(2, 5, 5))).toBe(first);
  });
});

describe('moveDrag', () => {
  const start = beginDrag(null, 't1', at(1, 0, 0))!;
  it('stays a tap below the threshold', () => {
    expect(moveDrag(start, at(1, DRAG_THRESHOLD - 1, 0)).moved).toBe(false);
  });
  it('becomes a drag at the threshold and stays one after returning', () => {
    const away = moveDrag(start, at(1, DRAG_THRESHOLD, 0));
    expect(away.moved).toBe(true);
    expect(moveDrag(away, at(1, 0, 0)).moved).toBe(true);
  });
  it('ignores other pointers', () => {
    expect(moveDrag(start, at(2, 99, 99))).toBe(start);
  });
});

describe('finishDrag', () => {
  const dragged = moveDrag(beginDrag(null, 't1', at(1, 0, 0))!, at(1, 50, 25));
  it('drops on the corner under the pointer', () => {
    expect(finishDrag(dragged, at(1, 50, 25), targets)).toEqual({ tileId: 't1', moved: true, lang: 'de' });
  });
  it('drops outside any corner with no target', () => {
    expect(finishDrag(dragged, at(1, 50, 75), targets)).toEqual({ tileId: 't1', moved: true, lang: null });
  });
  it('treats a release without movement as a tap, never a drop', () => {
    const tap = beginDrag(null, 't1', at(1, 50, 25))!;
    expect(finishDrag(tap, at(1, 50, 25), targets)).toEqual({ tileId: 't1', moved: false, lang: null });
  });
  it('ignores another pointer lifting', () => {
    expect(finishDrag(dragged, at(2, 50, 25), targets)).toBeNull();
  });
});

describe('generic drop-target keys', () => {
  const gaps: DropTarget<'0' | '1'>[] = [
    { lang: '0', rect: { left: 0, top: 0, right: 10, bottom: 10 } },
    { lang: '1', rect: { left: 20, top: 0, right: 30, bottom: 10 } },
  ];
  it('resolves a non-language key without a cast', () => {
    const key: '0' | '1' | null = cornerAt(gaps, 25, 5);
    expect(key).toBe('1');
  });
  it('carries the key type through finishDrag', () => {
    const d = moveDrag(beginDrag(null, 't1', at(1, 0, 0))!, at(1, 5, 5));
    const result = finishDrag(d, at(1, 25, 5), gaps);
    const key: '0' | '1' | null | undefined = result?.lang;
    expect(key).toBe('1');
  });
});
