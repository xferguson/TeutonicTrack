# I13 Pipeline Journey graph

Status: done (PR #27)

Depends on: I9, I12

Lane: UI

Branch: tt/i13-pipeline-journey-graph

## Files owned

- `src/journey/** (+ tests)`
- `src/screens/JourneyScreen.tsx`
- `src/main.tsx (graph wiring only, next to the content switch)`
- `e2e/journey.spec.ts (only if needed, never weakening assertions)`

## Goal

Derive the Journey graph from whichever `ContentSource` is active, so the content switch in `src/main.tsx` stays one line and the Journey works on both sample and pipeline data.
Real pipeline data cannot be generated yet (UNVERIFIED), so this is built against fixtures and the D4 output format (`function-<subclass>.json`, then `core-NNN.json`).

## Acceptance criteria

- A pure `buildGraph(...)` turns the pipeline's node files into a `JourneyGraph` that passes `validateGraph` (acyclic, 1-15 threads per node, 0-3 neighbours).
- One place picks the graph for the active source (sample graph for the sample source, built graph for a pipeline source), with no change to `src/contracts/content.ts`.
- `JourneyScreen` reads the graph from that place.
- A test fails loudly if any thread id in the graph is missing from the loaded threads, or any loaded thread is missing from the graph.
- Empty, one-file and many-file inputs are handled; an empty pipeline gives a clear error.
- Existing e2e still passes unchanged.
