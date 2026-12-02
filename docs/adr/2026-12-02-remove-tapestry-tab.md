# Remove the Tapestry tab, keep its data

Status: accepted

## Context

The Tapestry screen drew one coloured band per finished thread.
In use it was a wall of colour that told the learner nothing the Journey map did not.

## Decision

Remove the Tapestry route, screen, nav tab and styles.
An old `#/tapestry` link falls back to the Loom like any unknown hash.

Keep recording.
`src/tapestry/store.ts` still writes a row per finished round and a row per game result.
The `tapestry` store stays in IndexedDB, in backups and in migrations.

## Consequences

- Nothing is lost: history can feed a future progress view without a migration.
- The screen-only helper `summarise` is deleted.
- The e2e spec now checks that rounds are still recorded, not how they are drawn.
- Journey remains the one progress view.
