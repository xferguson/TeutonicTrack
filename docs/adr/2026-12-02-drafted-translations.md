# Missing languages are drafted without native review

Status: accepted

## Context

The user's sheet covers English, Swedish, Danish, Dutch and German.
The app has eight languages, so Afrikaans, Norwegian (Bokmål) and Icelandic were missing for all 2,276 words.
The user asked us to fill them in with our own translations and said no native speaker will verify them.
This matches the product vision: no native-speaker validation, proceed with sources as they are.

## Decision

- The three languages are drafted by Claude and committed as `data/source/loom-*-added.csv`, one row per sheet row.
- Each row is keyed by its row number and repeats the English word, so a misaligned file fails the import with a clear error.
- Where the sheet gives alternatives, the first is the one shown, and the draft follows the first meaning.
- Where the English word has several senses, the draft follows the sense in brackets (for example *bank (of river)*).
- Nouns carry gender: neuter in Norwegian, masculine, feminine or neuter in Icelandic, and none in Afrikaans.
- `data/source/SOURCES.md` says plainly that these columns are unreviewed.

## Consequences

- Expect errors, above all in Icelandic inflection and in rare or technical words.
- Where the sheet itself is wrong (see the issue log), the draft follows the English word, not the slip.
- A later review pass can correct a cell in the CSV and regenerate.
- The app should be able to flag these three languages as unreviewed.
