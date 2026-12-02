# W3 Serve the sheet content

Status: done (PR #66)

Depends on: W1, W2

Lane: UI (orchestrator: touches hotspots)

Branch: tt/w3-serve-sheet-content

## Files owned

- `src/main.tsx` (the content switch only)
- `package.json` (npm scripts for the data steps)
- `src/journey/store.ts` (tolerate unknown node ids, + test)
- `src/srs/cardStore.ts` (tolerate unknown thread ids, + test, only if needed)
- `e2e/**` (update specs that assume sample words; never weaken an assertion)

## Goal

Switch the live app from the 24-thread sample to the sheet's threads, without breaking existing learners' progress.

## Acceptance criteria

- `src/main.tsx` serves `pipelineSource`; the sample stays for tests.
- Journey and card progress saved against sample ids still load: unknown ids are ignored, and nothing throws (tests for both stores).
- Thread files stay lazy and precached: the app plays offline after one visit (e2e).
- The first-load bundle does not grow by more than a few kB; per-node chunks hold the words.
- `package.json` gains `data:threads` (W1's CLI) and the existing `data:*` scripts, in pipeline order.
- e2e: open the Journey, play the first little-words node, see a themed core node unlock.
