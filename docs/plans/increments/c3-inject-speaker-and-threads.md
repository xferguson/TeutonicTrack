# C3 Wire the speaker and threads in one place

Status: done (PR #45)

Depends on: none

Lane: cleanup (wiring)

Branch: tt/c3-inject-speaker-and-threads

## Files owned

- `src/main.tsx` (wiring lines only)
- `src/screens/DriftScreen.tsx`, `src/screens/ShiftLabScreen.tsx`
- `src/shiftlab/ForecastBoard.tsx` (the `forecastThreads` signal only)

## Goal

`main.tsx`, `DriftScreen` and `ShiftLabScreen` each create their own web speaker, and each one adds its own first-gesture unlock listeners.
Forecast reads threads from a global signal that `main.tsx` sets.
Both break the rule that wiring happens in one place.

## Acceptance criteria

- `main.tsx` creates the one `Speaker` and passes it to every screen; no screen calls `createWebSpeaker()`.
- Forecast receives threads as a prop through the Shift Lab mode props, and the `forecastThreads` signal is deleted.
- The content-source switch in `main.tsx` stays one line, and Forecast follows it (test: a different source changes Forecast's words).
- A test proves only one set of unlock listeners is registered.
- Full unit and e2e suites pass.

## Notes

- Touches `main.tsx`: C4 and C5 also do, so they come after this.
