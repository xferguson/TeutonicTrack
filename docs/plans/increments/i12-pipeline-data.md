# I12 Switch to pipeline data

Status: done (PR #26)

Depends on: D4, I8, I9

Lane: UI

Branch: tt/i12-pipeline-data

## Files owned

- `src/content/pipelineSource.ts (+ test)`
- `src/main.tsx (composition root swap only)`

## Goal

Serve the full generated catalogue instead of the 24-thread sample.

## Acceptance criteria

- `ContentSource` over `data/threads/*.json`, validated, lazy-loaded per Journey node and precached.
- Sample data kept for tests.
- e2e: a node's rounds come from pipeline data; offline still works.
