# I8 Cards and storage v2

Status: done (PR #11)

Depends on: none

Lane: UI (logic)

Branch: tt/i8-cards-storage

## Files owned

- `src/srs/** (+ tests)`
- `src/contracts/cards.ts (new file)`
- `src/app/events.ts (+ test, new file)`
- `src/storage/db.ts (append migration v2 only)`
- `src/storage/backup.ts (STORES only)`
- `src/screens/LoomScreen.tsx (emit events only)`

## Goal

Background spaced repetition per thread × language, invisible to the learner, plus the storage the rest of M3 needs.

## Acceptance criteria

- IndexedDB migration v2 appends `cards`, `journey` and `tapestry` stores (never edit v1); backup includes them; migration test from v1 data.
- `src/app/events.ts`: a tiny typed event bus with `placement` and `roundComplete` events; `LoomScreen` emits them (two small calls). Later features subscribe instead of editing `LoomScreen`.
- `ts-fsrs` (already installed) card per thread × language; placement results map to ratings: first try → Good, after a hint → Hard, wrong → Again.
- A round picker: due cards first, then new threads in Bodmer order; pure and tested with an injected clock.
- The Loom uses the picker instead of plain sequence (keep the resume-where-you-left-off behaviour).

## Notes

- Contract `src/contracts/cards.ts` is a new file owned by this increment.
