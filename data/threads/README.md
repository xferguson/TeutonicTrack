# Generated threads

This folder holds one file per Journey node, named `<tier>-<theme>-<NN>.json` (for example `function-time-01.json`, `core-climate-scenery-03.json`).
Each file is a JSON array of threads that passes `validateThreads`; the whole set passes it together.
Do not edit the files by hand.

## Where they come from

The word sheet, via `data/words/words.json` (the words) and `data/words/branches.json` (the branches and nodes, in Journey order).
`data/journey/branches.json` is the branch manifest: each branch lists its node files once, in order.
The formats are fixed in `docs/plans/2026-12-02-word-sheet-content.md`.

- Adverbs are `function` tier and everything else is `core`; `<theme>` is the sheet category with `_` turned into `-`.
- Ids are slugs of the English word. A sheet word that means the same as a sample thread (`data/sample/threads.json`) keeps that thread's id.
- Where several sheet words share an English word, the clue gets the sheet's bracketed sense, then the part of speech, then a number.
- Sound rules are tagged by the same `tagThreads` the Wiktionary pipeline uses.
- Gender and notes from the sheet are not carried over (the `Thread` contract has no field for them).

## Regenerate

```
node scripts/data/build-sheet-threads.ts
```

It needs no network and gives identical output on identical input.
If `data/words/` changes (rerun `node scripts/data/build-words.ts` and `node scripts/data/build-branches.ts` first), rerun it and commit the output; on a merge conflict, rerun it rather than merging by hand.

The Wiktionary pipeline (`node scripts/data/build.mjs`, `function-<subclass>.json` and `core-NNN.json`) is a separate, unverified path; it never deletes the sheet's files.
Sources and licence: see `data/ATTRIBUTION.md`.
