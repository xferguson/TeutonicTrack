# Word-sheet content: putting the 2,276 words into the games

Status: planned

## Why

D5 imported the user's word sheets into `data/words/` (2,276 words, all eight languages, ordered into themed branches).
Nothing in the app reads them yet: the games still play the 24-thread sample, and `data/threads/` is empty because the Wiktionary run (D4) has never been verified.
This plan turns the sheet into the app's real content and spreads the work over increments W1–W10 that several sessions can run at once.
The decision behind it is `docs/adr/2026-12-02-word-sheet-is-first-content.md`.

## Waves

- **Wave 1, start at once, in parallel:** W1, W2, W5, W6, W7.
  None of them shares a file with another.
- **Wave 2:** W3 (needs W1 and W2), W4 (needs W1), W8 (needs W1; colour tiles by gender, as the user chose).
- **Wave 3:** W9 (needs W1 and W4), W10 (needs W2 and W4).

One session can orchestrate two workers at a time, so three sessions can clear wave 1 together.

## Shared formats

These are fixed here so W1 and W2 (and W6 and W7) can be built in parallel against fixtures.
Change them only by editing this section in its own PR first.

### Thread files

- W1 writes one file per Journey node: `data/threads/<tier>-<theme>-<NN>.json`.
- `<tier>` is `function` for adverbs and `core` for nouns, verbs and adjectives, so the names match `pipelineSource`'s existing `^(function|core)-.+\.json$` check.
- `<theme>` is the D5 category with `_` turned into `-` (`climate-scenery`, `verbs`, `adjectives`).
- `<NN>` is the node's place in its branch, two digits from `01`.
- Each file is a JSON array of `Thread` objects that passes `validateThreads`.

### Branch manifest

W1 also writes `data/journey/branches.json`, outside `data/threads/` so the thread glob never sees it:

```json
{
  "branches": [
    { "id": "function-time", "tier": "little", "theme": "time", "score": 5.87,
      "files": ["function-time-01.json", "function-time-02.json"] }
  ]
}
```

- Branches are listed in priority order (Bodmer's tiers, then weighted frequency, as in `docs/adr/2026-12-02-frequency-weighted-journey-order.md`).
- `files` are in order inside the branch.
- Every thread file appears in exactly one branch.

### Corrections overlay

W7 adds `data/source/corrections.csv`, the only place a sheet or drafted cell is corrected:

```csv
sheet,row,lang,value,note
nouns,13,de,die Erde,"sheet slip: die Erda"
```

- `sheet` is `nouns`, `adverbs`, `adjectives` or `verbs`; `row` is the 1-based data row; `lang` is any of the eight codes.
- W6's review export produces rows in this format, so a reviewer's answers paste straight in.
- `data/source/alignment.csv`, in the same format, is applied after it; see `docs/adr/2026-12-03-cognate-alignment.md`.

## Rules for every W increment

- Generated JSON (`data/words/`, `data/threads/`, `data/journey/`) is never merged by hand.
  On a conflict, merge `main`, rerun the generators, and commit their output.
- Workers don't edit `package.json`; run scripts with `node <path>`.
  W3 adds any npm scripts.
- Only W3 touches `src/main.tsx`; only W8 touches `src/contracts/`.
