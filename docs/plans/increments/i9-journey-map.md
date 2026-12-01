# I9 Journey map

Status: done (PR #16)

Depends on: I8

Lane: UI

Branch: tt/i9-journey-map

## Files owned

- `src/journey/** (+ tests)`
- `src/contracts/journey.ts (new file)`
- `src/screens/JourneyScreen.tsx`
- `src/journey/journey.css`
- `src/main.tsx (replace the Journey placeholder route only)`

## Goal

The branching Journey: themed nodes of 8–15 threads in Bodmer's order; finishing a node unlocks 1–3 neighbours and the learner chooses the route.

## Acceptance criteria

- Node graph as data (little words → core words → drift, plus sound-rule nodes), validated.
- Unlock logic pure and tested; state in the `journey` store from I8.
- Drawn as an illuminated interlace grid: done nodes coloured, unlocked outlined, locked faint.
- Choosing a node sets which threads the Loom serves.
- e2e: finish a node (with a test hook or tiny fixture), see neighbours unlock.
