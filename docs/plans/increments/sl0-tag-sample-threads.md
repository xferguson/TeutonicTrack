# SL0 Tag the sample threads

Status: done (PR #33)

Depends on: none

Lane: Data

Branch: tt/sl0-tag-sample-threads

## Goal

The sample threads carry the sound-correspondence rule tags the D1 engine finds, so Shift Lab's exposure counter and the Loom's Why chip work on the data the live app plays.

## Files owned

- `data/sample/threads.json`
- `scripts/data/tag-sample.mjs` and its test
- `src/content/sampleSource.test.ts`
- this brief

## Acceptance

- `scripts/data/tag-sample.mjs` is deterministic: it reads the sample file, tags each thread with `tagThreads` (D4), and rewrites the file with stable formatting, so the diff is only the added `rules`.
- No `why` text is added and no tag is written by hand.
- Every rule id exists in `data/rules/catalogue.json`.
- The sample test asserts that `rules` equals what the tagger produces (stronger than the old "no rules" check), and still forbids `why`.
- Unit, e2e, typecheck and build pass.
