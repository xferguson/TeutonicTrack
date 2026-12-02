# C6 Round-end specs on the real tagged sample

Status: done (PR #46)

Depends on: none

Lane: cleanup (tests)

Branch: tt/c6-round-end-specs-on-real-tags

## Files owned

- `e2e/roundEnd.spec.ts`, `e2e/roundEndSetup.ts`, `e2e/injectFields.ts` (+ its test)

## Goal

The Why-chip specs rewrite the minified JS bundle to add rule tags and `why` text to one thread.
Since SL0, the sample threads carry real rule tags, so the rules half of that hack is no longer needed.

## Acceptance criteria

- Specs that test rule notes use a real tagged sample thread, with no bundle rewrite.
- The bundle rewrite remains only for `why` text (none exists yet), and its code says so and points to the pipeline data that will replace it.
- If no spec needs `why` text, delete `injectFields.ts` and the rewrite entirely.
- Every assertion is kept; the full e2e suite passes.
