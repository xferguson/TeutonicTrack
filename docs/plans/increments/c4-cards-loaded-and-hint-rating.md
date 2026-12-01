# C4 A cards-loaded signal, and rate "Hard" only after a real hint

Status: done (PR #50)

Depends on: C3

Lane: cleanup (logic, small bugs)

Branch: tt/c4-cards-loaded-and-hint-rating

## Files owned

- `src/srs/cardStore.ts`, `src/srs/scheduler.ts` (+ tests)
- `src/shiftlab/ForecastBoard.tsx` (its `loadSeen` only)
- `src/loom/fray/plan.ts` (+ test)

## Goal

Two small bugs:

- **Cards load asynchronously, and each consumer copes differently.**
  Forecast awaits `loadCards()` itself, and the Fray never frays the first round after a load because cards aren't there yet.
- **"After a hint → Hard" is approximated as "any earlier miss".**
  The Loom only shows a hint after `HINT_AFTER_MISSES` (2) misses, so one miss with no hint is wrongly rated Hard.

## Acceptance criteria

- `cardStore` exposes a `cardsLoaded` signal (true once the stored cards are read, or the read failed visibly).
- Forecast and the Fray plan wait for it instead of their own workarounds; the first round after load can fray when the card is strong (test).
- `ratingFor` gives Hard only when a hint was actually shown (`priorMisses >= HINT_AFTER_MISSES`, one source of truth for the threshold); one earlier miss without a hint is Good (red test first).
- Mutation check on the rating and the loaded gate, reported in the PR.
