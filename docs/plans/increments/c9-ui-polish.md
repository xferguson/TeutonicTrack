# C9 Small UI fixes: phone nav and voice status

Status: done (PR #51)

Depends on: C3

Lane: cleanup (UI)

Branch: tt/c9-ui-polish

## Files owned

- `src/theme/chrome.css`, the nav markup in `src/main.tsx` (nav only)
- `src/audio/useVoiceAvailability.ts`, `src/audio/audio.css` (+ tests)
- `e2e/games-nav.spec.ts`, `e2e/audio.spec.ts`

## Goal

- With six links, the main nav wraps to two lines on a 360 px phone.
- Settings shows "no voice on this device" for a moment before voices load.

## Acceptance criteria

- The nav fits one line at 360 px (e.g. shorter labels with full names as accessible names, or a compact menu); link accessible names unchanged; keyboard reachable.
- Voice status reads "checking voices…" until the first `voiceschanged` or a short timeout, then the real status (tested with the late-voices fake).
- e2e: no nav overflow at 360 px; no "no voice" flash with late-loading voices.

## Notes

- Touches the nav in `main.tsx`: merge `main` after C3 lands.
