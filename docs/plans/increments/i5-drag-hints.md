# I5 Drag and hints

Status: done (PR #12)

Depends on: none (I3 done)

Lane: UI

Branch: tt/i5-drag-hints

## Files owned

- `src/loom/drag.ts (+ test)`
- `src/loom/hints.ts (+ test)`
- `src/loom/drag.css`
- `src/screens/LoomScreen.tsx`
- `e2e/drag.spec.ts`

## Goal

Place tiles by dragging as well as by tap-tap, with the same placement logic; after two misses on a tile, show a spelling-cue hint.

## Acceptance criteria

- Pointer Events drag (mouse, touch, pen), no library; dropping on a corner calls the same `place()` as tap-tap.
- A drop outside any corner returns the tile to the tray with no miss counted.
- Hints come from a pure, tested function mapping a form to cues (e.g. å → Swedish/Norwegian/Danish; ij → Dutch; ß → German; þ/ð → Icelandic); the hint names candidate languages, never the answer outright.
- Hint appears after the second miss on that tile (`misses` in `RoundState`).
- Reduced motion respected; tap-tap still works; screen-reader labels unchanged.
- e2e: complete a round by drag on a phone viewport; two misses show a hint.

## Notes

- Touches `LoomScreen.tsx`, which I6, I8 and I11 also touch: keep the change focused and merge `main` often.
