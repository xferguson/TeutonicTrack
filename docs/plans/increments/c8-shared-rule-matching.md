# C8 One rule matcher for the pipeline and the Transmuter

Status: done (PR #47)

Depends on: none

Lane: cleanup (logic)

Branch: tt/c8-shared-rule-matching

## Files owned

- `scripts/data/rules/**` (split pure matching from file reading)
- `src/shiftlab/transmuter.ts` (+ test)

## Goal

The Transmuter's `findChange` copies the D1 tagger's matching, because the tagger also reads the catalogue from disk and can't be imported by the app.
A test keeps the two in step, but it is still duplicated logic.

## Acceptance criteria

- The tagger's matching becomes a pure module with no file system access, importable by the app the way `parseCatalogue` already is.
- The Transmuter uses it; `findChange` and its copy of the matching are deleted.
- The D1, D4 and SL0 tests pass unchanged; `data/sample/threads.json` regenerates identically (run `scripts/data/tag-sample.mjs` and show no diff).
