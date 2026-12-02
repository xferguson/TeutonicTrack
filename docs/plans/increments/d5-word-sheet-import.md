# D5 Word-sheet import and Journey order

Status: in review (PR #57)

Depends on: none

Lane: data

Branch: claude/bold-pascal-1i16oh

## Files owned

- `data/source/**`, `data/words/**`, `data/README.md`
- `scripts/data/*.ts` and `scripts/data/frequency.py` (+ tests)

## Goal

Import the user's four word sheets, complete the missing languages, and order the words into Journey branches and nodes.

## Acceptance criteria

- All 2,276 words load with a form in all eight languages; a misaligned drafted row fails the import.
- Drafted Afrikaans, Norwegian and Icelandic are marked unreviewed in `data/source/SOURCES.md`.
- Words are ordered little words first, then core themes, by weighted frequency, in nodes of 8–15.
  See `docs/adr/2026-12-02-frequency-weighted-journey-order.md`.
- Not yet wired into the app or the D4 output; that is a follow-up for whoever owns the Journey graph.
