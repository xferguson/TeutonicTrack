# C5 The Loom plays the chosen journey node

Status: done (PR #52)

Depends on: C3

Lane: cleanup (bug)

Branch: tt/c5-loom-follows-journey-node

## Files owned

- `src/main.tsx` (the Loom route only)
- `src/journey/**` (+ tests)
- `e2e/journey.spec.ts`

## Goal

Choosing a node on the Journey map only sets the Loom's starting thread; after that the picker serves every thread.
The I9 brief said choosing a node sets which threads the Loom serves.

## Acceptance criteria

- With a node chosen, the Loom only serves that node's threads (through the existing picker), and says which node it is playing, with a way back to all threads.
- With no node chosen, behaviour is unchanged.
- Works with both content sources (sample graph and the pipeline graph from I13).
- e2e: choose a node, play rounds, and see only its threads.
