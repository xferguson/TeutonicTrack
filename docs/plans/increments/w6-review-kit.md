# W6 Native-review kit

Status: done (PR #62)

Depends on: none

Lane: data

Branch: tt/w6-review-kit

## Files owned

- `scripts/data/review-export.ts` (+ test), new
- `data/review/**` (generated sheets and a short guide)

## Goal

Make it cheap for a native speaker to check the drafted languages, starting with the words most likely to be wrong.

## Acceptance criteria

- One CSV per drafted language in `data/review/`: `sheet,row,english,draft,correction,note`.
- Rows are ranked by doubt: technical themes first (motor and bicycle, train, ship, tools), then words with no frequency reading for that language in `data/words/frequency.json`, then the rest by rising frequency.
- The guide (`data/review/README.md`) explains in plain words what to fill in, including gender markers for nouns.
- Filled-in rows convert to the corrections overlay format in `docs/plans/2026-12-02-word-sheet-content.md` with one command; test the conversion.
- The export is deterministic.
