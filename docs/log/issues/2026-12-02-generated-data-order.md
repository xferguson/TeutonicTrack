# Generated data goes stale when parallel data increments merge

Pattern: yes

## What happened

W1, W6 and W7 were built in parallel in wave 1.
W7 changes `data/words/` (the corrections overlay), and both W1 (`data/threads/`, `data/journey/`) and W6 (`data/review/*.csv`) are generated from `data/words/`.
Each PR was green on its own, but whichever merged after W7 would ship output built from the old words (for example the review sheet still read *to prnounce*).

## Root cause

The plan's dependency graph only lists edges that block *building* an increment.
It has no edge for "generated from the output of", so the merge order of data increments was left to chance.
`scripts/data/sheet-threads.test.ts` does catch stale thread files (it compares the committed files to a fresh build), but nothing checks the review sheets.

## Fix

The orchestrator merged W6, then merged `main` into W7 and reran `node scripts/data/review-export.ts export` there; W1 then merges `main` after W7 and reruns its generator.
Proposed lasting fixes are in `docs/log/retros/2026-12-02-word-sheet-wave-one.md`.
