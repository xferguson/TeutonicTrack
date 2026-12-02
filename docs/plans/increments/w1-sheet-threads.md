# W1 Sheet words as threads

Status: done (PR #64)

Depends on: D5

Lane: data

Branch: tt/w1-sheet-threads

## Files owned

- `scripts/data/sheet-threads.ts` (+ test) and its CLI `scripts/data/build-sheet-threads.ts`
- `data/threads/*.json` (generated), `data/threads/README.md`
- `data/journey/branches.json` (generated)
- `scripts/data/build.mjs` (only the guard that stops it deleting the sheet's files, + test)

## Goal

Turn `data/words/words.json` and `data/words/branches.json` into validated `Thread` files and a branch manifest, in the formats fixed in `docs/plans/2026-12-02-word-sheet-content.md`.

## Acceptance criteria

- One file per D5 node, named `<tier>-<theme>-<NN>.json`; adverbs are `tier: "function"`, everything else `"core"`.
- Every file passes `validateThreads` (from `src/content/validate.ts`), and so does the whole set together.
  That means ids and English clues are unique across all files.
- **Ids** are kebab-case slugs of the English word (`house`, `to-see`, `at-home`).
  Where a sample thread in `data/sample/threads.json` has the same meaning, its id is reused, so learners' cards survive the switch (test this).
  Clashes across parts of speech get a suffix (`light-noun`, `light-adj`).
- **English clue:** `forms.en` is the English word.
  Where two words share it (the sheet has *copy*, *bath*, *to ask* twice, among others), the sheet's bracketed sense is added: `copy (of a book)`.
  `gloss` is the clue with the sense spelled out.
- Gender and notes from D5 are not carried over (the `Thread` contract has no field for them; see W8).
- Sound rules are tagged with the existing `tagThreads` from `scripts/data/build.mjs`, so Shift Lab gets rule data at once.
- `data/journey/branches.json` lists every file exactly once, in D5 branch order.
- Running `node scripts/data/build.mjs` no longer deletes the sheet's files: its cleanup only removes files it wrote itself (test).
- Rerunning the CLI on unchanged input gives byte-identical output.
- `data/threads/README.md` says where the files come from and how to regenerate them.
- The app is unchanged: `src/main.tsx` still serves the sample (W3 switches it).
