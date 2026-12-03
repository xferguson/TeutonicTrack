# Sources of the word lists

## The user's sheet

Files: `loom-nouns.csv`, `loom-adverbs.csv`, `loom-adjectives.csv`, `loom-verbs.csv`.
These are the user's Google Sheet "Loom of Language - Teutonic Word List", exported as CSV on 2026-12-02 and committed unchanged.
They hold English, Swedish, Danish, Dutch and German.
Nouns and adverbs have a category column that follows Bodmer's thematic groups.
Adjectives and verbs have none.
Where a cell lists several alternatives (separate lines or commas), the first is the one the app shows.
Known slips in the sheet are recorded in `docs/log/issues/2026-12-02-word-sheet-slips.md`.
They are not corrected in these files.

## Drafted translations

Files: `loom-nouns-added.csv`, `loom-adverbs-added.csv`, `loom-adjectives-added.csv`, `loom-verbs-added.csv`.
The sheet has no Afrikaans, Norwegian (Bokmål) or Icelandic.
These columns were drafted by Claude, one row per sheet row, keyed by row number and checked against the English word.
They have **not** been checked by a native speaker.
Nouns carry a marker: `(n)` for neuter in Norwegian, `(m)`, `(f)` or `(n)` in Icelandic, and `(pl)` for plurals.
Afrikaans has no grammatical gender.
Icelandic adjectives are in the masculine nominative singular, and verbs are infinitives without "að".

## Corrections and alignment

Files: `corrections.csv`, `alignment.csv`.
Both have the columns `sheet,row,lang,value,note` and replace one cell each; the sheets above stay unchanged.
`corrections.csv` is applied first and fixes slips in the sheet (wrong letters, wrong words).
`alignment.csv` is applied second.
It chooses, for each set, the word that best shows how the languages are related without teaching a word people don't use, as `docs/adr/2026-12-03-cognate-alignment.md` describes.
It also modernises spelling (German ß, Dutch after 1947, Swedish after 1906), fixes noun genders, and corrects meanings that did not match the English.
Every row's `note` starts with its reason (`usage`, `cognate`, `meaning`, `spelling`, `form`, `gender` or `slip`), then says why.
Like the drafted translations, these choices have not been checked by a native speaker.

Danish is written in lowercase except for proper names, as Danish has been since 1948; the sheet's capitals are changed when the words load (`docs/adr/2026-12-03-modern-danish-case.md`).

## Frequencies

`data/words/frequency.json` comes from the `wordfreq` Python package, whose data is licensed CC BY-SA 4.0.
It has no Afrikaans data.
