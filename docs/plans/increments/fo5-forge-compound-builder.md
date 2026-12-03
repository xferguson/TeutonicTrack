# FO5 Forge compound builder

Status: planned

Depends on: FO4

Lane: UI

Branch: tt/fo5-forge-compound-builder

## Files owned

- `src/forge/builder.ts` (+ test): pure puzzle building and judging
- `src/forge/buildStore.ts` (+ test): progress via `createProgressStore('forge', 'build', 'forgeBuild')`
- `src/forge/BuilderMode.tsx`
- `src/forge/builder.css`
- `src/screens/ForgeScreen.tsx` (add one mode entry only)
- `e2e/forge-builder.spec.ts` (new)

## Goal

The building tier: given a meaning (glove), assemble the compound from part tiles in each active language that has it (*Hand* + *Schuh*, *hand* + *schoen*, *hand* + *ske*).

## Acceptance criteria

- Puzzles come only from compounds the learner has solved as a riddle (from FO4's progress), so building follows recognition, as the vision asks.
- For each language in the compound's `cognates` that is active, the learner picks the parts in order from tiles: the right parts plus 2 distractor parts from other compounds in that language.
  Linking elements are placed automatically.
- A finished word is spoken and shown whole; no free typing anywhere.
- One `gameRoundComplete` `{ game: 'forgeBuild', id: <compound id>, correct: <no misses> }` per puzzle.
- Locked until at least 3 riddles are solved; the reason is shown in text, via `lockedReason`.
- Tap and keyboard; labelled tiles; reduced motion.
- e2e: with three solved riddles seeded, build one compound.

## Events, data, loading

- Emits `gameRoundComplete` with `game: 'forgeBuild'`; it reuses FO4's store for unlocking and its own key in the `forge` store for progress.
- Data comes from `src/forge/compounds.ts` (static).
- Until FO4's progress has loaded, show "Loading…" and don't decide whether it is locked.

## Notes

- Consider reusing the Fray's letter-tile pieces if they fit; don't force it.
