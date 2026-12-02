# Checking the drafted languages

Afrikaans, Norwegian and Icelandic were drafted, not written by native speakers.
There is one sheet per language: `af.csv`, `nb.csv` and `is.csv`.
Open one in any spreadsheet program.

## What is in each row

- `english`: the word, with a hint in brackets where the English is ambiguous.
- `draft`: our draft in your language.
- `correction`: **fill this in only if the draft is wrong or unnatural.** Leave it empty if the draft is fine.
- `note`: optional. Say why, or mention other good options.
- `sheet` and `row`: where the word lives. Please do not change them.

## What to type in `correction`

Write the whole corrected word, as you would like to see it, not just the part that changed.

- **Nouns need their gender.**
  Icelandic: add `(m)`, `(f)` or `(n)` after the word, for example `bakki (m)`.
  Norwegian: add `(n)` for neuter nouns, and nothing for common-gender nouns (en/ei), for example `hus (n)`.
  Afrikaans has no gender, so write the plain word.
- A plural-only noun gets `(pl)`, for example `buxur (pl)`.
- Verbs, adjectives and adverbs take no marker.
  Verbs are in the infinitive without "to".
- If there are several good words, put the best one in `correction` and the others in `note`.

## Where to start

The rows are ranked by doubt, so the first rows matter most:

- Technical words come first (motors and bicycles, trains, ships, tools).
- Next come words that we had no frequency reading for in your language.
- The rest follow, rarest words first.

Even checking the first few hundred rows helps a lot.

## Sending it back

Save the file as CSV with the same name and the same columns.
It is then turned into the corrections list with one command:

```
node scripts/data/review-export.ts convert > corrections-from-review.csv
```

That prints `sheet,row,lang,value,note` for every row with a `correction`, which is the format of `data/source/corrections.csv`.
Do not re-run `export` after you have filled a sheet in, because it overwrites the sheet.
