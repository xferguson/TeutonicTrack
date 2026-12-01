# SL4 Forecast

Status: done (PR #39)

Depends on: SL2

Lane: UI

Branch: tt/sl4-forecast

## Files owned

- `src/shiftlab/forecast.ts` (+ test)
- `src/shiftlab/ForecastBoard.tsx`
- `src/shiftlab/forecast.css`
- `e2e/forecast.spec.ts` (new)
- `src/screens/ShiftLabScreen.tsx` (add one mode entry only)

## Goal

**Prediction:** a never-seen English word must be matched to its form in up to 3 languages; the learner's collected rules act as hints.
This puts recognition before production, as Bodmer asks.

## Acceptance criteria

- "Never seen" means the thread has no card in `src/srs` for those languages; the picker is pure and tested with an injected card map and clock.
- Each language offers 4 choices; distractors are real forms of other words in that language (never an invented spelling), plus near-misses from the rule's `counterExamples` where available.
- A **Hint** button reveals which learned rule applies and highlights the letters it changes; using it is recorded (it does not block completion).
- Results feed the existing scheduler through the `placement` event (first try → Good, after a hint → Hard, wrong → Again), so no change to `src/srs` is needed.
- Works on the sample threads and on catalogue examples; with zero eligible words, the mode says why and how to unlock more (play the Loom).
- Tap and keyboard; labelled choices; reduced motion; spoken forms when sound is on.
- e2e: answer a Forecast round, use one hint, and see the result recorded.

## Notes

- Runs in parallel with SL3; the two only share the Shift Lab home, which SL2 builds as a list of modes so each adds one entry.
