# W2 Themed Journey graph

Status: done (PR #60)

Depends on: none (built against fixtures in the W1 formats)

Lane: UI

Branch: tt/w2-themed-journey

## Files owned

- `src/journey/branchGraph.ts` (+ test), new
- `src/journey/themeTitles.ts` (+ test), new
- `src/journey/journeyGraph.ts` (choose the branch graph when a manifest is present)
- `src/journey/buildGraph.ts` (only if a shared helper moves out of it)

## Goal

Build the Journey from the branch manifest so it branches by theme, as the product vision describes, instead of one long chain.

## Acceptance criteria

- A pure `buildBranchGraph(manifest, files)` turns `data/journey/branches.json` (format in `docs/plans/2026-12-02-word-sheet-content.md`) into a `JourneyGraph` that passes `validateGraph`.
- Inside a branch, each node unlocks the next.
- Little-word branches are open from the start.
  Finishing the first node of a branch also opens the head of one or two branches further down the priority list, so the map fans out and no node has more than 3 neighbours.
  Every branch head can be reached, and a higher-ranked branch never needs more steps to reach than a lower-ranked one.
- Node titles read well: `Weather and landscape 2`, `Little words: time`, `Verbs 14`.
  The theme-to-title table lives in `themeTitles.ts` and covers every D5 category (test that none is missing).
- `loadJourneyGraph` uses the manifest when the pipeline source is active and a manifest is present; otherwise it keeps today's behaviour (sample graph, or `buildGraph` for D4-only files).
- Tests use small fixture manifests: zero branches (clear error), one branch of one node, many branches.
- No change to `src/main.tsx` or the content switch.
