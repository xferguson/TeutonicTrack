# W7 Corrections overlay and sheet slips

Status: done (PR #63)

Depends on: D5

Lane: data

Branch: tt/w7-corrections-overlay

## Files owned

- `scripts/data/loader.ts`, `scripts/data/corrections.ts` (+ tests)
- `data/source/corrections.csv`, new
- `data/words/*.json` (regenerated)
- `docs/log/issues/2026-12-02-word-sheet-slips.md` (mark what is fixed)

## Goal

Correct sheet and drafted cells in one reviewable file, without editing the user's exported sheets, and fix the slips already logged.

## Acceptance criteria

- `corrections.csv` follows the format in `docs/plans/2026-12-02-word-sheet-content.md` and is applied when the words are loaded.
- Bad corrections fail with a clear error: unknown sheet, row out of range, unknown language, empty value, or a value equal to the current one.
- Every slip in the issue log that has an obvious correction is fixed through the overlay (for example *die Erda* → *die Erde*, *schium* → *schuim*, *to prnounce* → *to pronounce*).
  Where the right fix is unclear, the issue log says so.
- Fixing the English of a row also fixes the echo check for its drafted row.
- `data/words/` is regenerated (words, frequency, branches) and the change is a readable diff.
