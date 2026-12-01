# C2 One way to seed IndexedDB in e2e

Status: done (PR #49)

Depends on: none

Lane: cleanup (tests)

Branch: tt/c2-e2e-seed-helpers

## Files owned

- `e2e/support/seed.ts`, `e2e/support/idb.ts`, `e2e/storage.ts`
- The seeding code only, in: `e2e/drift.spec.ts`, `e2e/fray.spec.ts`, `e2e/journey.spec.ts`, `e2e/odd-one-out.spec.ts`, `e2e/shift-lab.spec.ts`, `e2e/tapestry.spec.ts`, `e2e/forecast.spec.ts`, `e2e/transmuter.spec.ts`

## Goal

Several specs open IndexedDB with their own copy of the setup, and `e2e/support/seed.ts`, `e2e/support/idb.ts` and `e2e/storage.ts` overlap.
Keep one helper module.

## Acceptance criteria

- One module in `e2e/support/` seeds and reads stores; the other helper files are merged into it or deleted.
- No spec calls `indexedDB.open` directly.
- Every assertion is unchanged; the full e2e suite passes on your own `E2E_PORT`, run twice.
