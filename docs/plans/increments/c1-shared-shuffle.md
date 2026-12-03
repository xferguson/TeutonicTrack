# C1 One shared shuffle

Status: done (PR #42)

Depends on: none

Lane: cleanup

Branch: tt/c1-shared-shuffle

## Files owned

- `src/lib/random.ts` (new, + test)
- The shuffle code only, in: `src/shiftlab/forecast.ts`, `src/shiftlab/detective.ts`, `src/shiftlab/transmuter.ts`, `src/loom/round.ts`, `src/loom/fray/gaps.ts`, `src/drift/round.ts`, `src/drift/oddOneOut.ts`

## Goal

The Fisher–Yates shuffle (and the injected `Random` type) is written separately in seven modules.
Replace them with one tested module.

## Acceptance criteria

- `src/lib/random.ts` exports `shuffle(items, random)` (pure, never mutates its input) and the `Random` type; tested for an empty list, one item, determinism with a seeded random, and that it is a permutation.
- Every listed module imports it; no other shuffle implementation is left (`grep` for the loop in the PR body).
- Behaviour is unchanged: existing unit and e2e tests pass untouched.
  If a test relied on a module's own shuffle order, explain the change in the PR.
