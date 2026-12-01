# DR2 Drift game

Status: done (PR #34)

Depends on: G0, DR1

Lane: UI

Branch: tt/dr2-drift-game

## Files owned

- `src/screens/DriftScreen.tsx` (replace the G0 placeholder)
- `src/drift/round.ts` (+ test)
- `src/drift/store.ts` (+ test)
- `src/drift/drift.css`
- `e2e/drift.spec.ts` (new)

## Goal

The Drift game: a cognate pair is shown (deer/Tier); the learner chooses the current meaning, then the reveal tells the short history.

## Acceptance criteria

- The screen is built as a list of modes (this round now; DR3 adds one entry).
- A round shows the English form and its cognate side by side in that language's colour, and asks "What does *Tier* mean today?" with the entry's choices.
- Correct or wrong, the reveal shows the history and the shared ancestor; wrong answers are explained, no lives or timer.
- Round order is pure and tested (injected random source): unseen pairs first, then pairs answered wrongly, then the rest; only active languages are used.
- Progress (seen and correct per pair) is stored in the `drift` store from G0, validated on read, with a slow load never overwriting newer answers; storage refused degrades visibly.
- Drift does not emit `roundComplete` yet: the tapestry and journey stores record any thread id they receive, so Drift pair ids would add bogus rows.
  A typed Drift event or an id filter is a follow-up (a test guards that no event is emitted).
- Tap and keyboard; labelled choices; reduced motion; the device voice reads both forms when sound is on.
- Zero active languages with drift data: the screen says which languages to turn on.
- e2e: play a round correctly and one wrongly, see both reveals, and see progress kept after a reload.
