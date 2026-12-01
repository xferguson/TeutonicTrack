# FSRS spaced repetition, invisible to the learner

Status: accepted

## Context

The product must not feel like a flashcard app.
But it still needs to space practice and adapt difficulty.

## Decision

Keep one FSRS card (`ts-fsrs`) per thread × language in IndexedDB.
Each placement result in a game feeds it: first try, after a hint, or wrong.
Cards pick which threads games serve and how hard rounds are; the learner never sees a review queue.

## Consequences

- Games must report placement results through one shared interface.
- Difficulty features (near-twins, Fray) read card strength rather than levels.
