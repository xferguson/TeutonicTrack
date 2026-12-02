# W9 Odd-one-out sets from the sheet

Status: done (PR #71)

Depends on: W1, W4

Lane: data

Branch: tt/w9-odd-one-out-from-sheet

## Files owned

- `scripts/data/odd-sets.ts` (+ test), new
- `data/drift/drift.json` (append `oddSets` only)

## Goal

Feed Drift's odd-one-out mode from the sheet: meanings where most languages share a root and one has a word from another root (Danish *Sky* beside *wolk*, *Wolke*, *moln*).

## Acceptance criteria

- A pure finder picks candidates: one form clearly unlike the others (edit distance and shared sound-rule tags), the rest clearly alike.
- Each candidate becomes an `OddSet` with four forms, a short reason in our own words, and `reviewed: false`.
- Only the candidates the finder is most sure of are kept (at least 20, at most 100); the cut-off is in the test.
- Check how the Drift screen treats `reviewed: false` and keep that behaviour; don't show unreviewed sets if the game hides them today.
- Existing pairs and sets in `drift.json` are untouched.
