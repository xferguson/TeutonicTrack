# I11 Fray build tier

Status: done (PR #22)

Depends on: I5, I8

Lane: UI

Branch: tt/i11-fray

## Files owned

- `src/loom/fray/** (+ tests)`
- `src/loom/fray.css`
- `src/screens/LoomScreen.tsx (mode switch only)`

## Goal

For strong threads, a tile arrives partly unravelled (missing letters) and the learner rebuilds it from letter tiles.

## Acceptance criteria

- Which letters to remove is pure and tested (prefer letters that show a tagged sound rule when tags exist).
- Letter tiles placed by tap and drag (reuse I5 drag).
- Triggered by card strength from I8; never on a learner's first sight of a thread.
