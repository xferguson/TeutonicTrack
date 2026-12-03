# Drift data

`drift.json` holds the content for the Drift game: cognate pairs whose meanings have drifted apart, and odd-one-out sets.

## Status: not checked by a person

This file was compiled by hand from the author's own knowledge of etymology.
It was not generated from a dictionary dump, and **none of it has been checked by a person or against live Wiktionary.**
Every entry has `"reviewed": false` until someone does that.
The sandbox it was written in could not reach `kaikki.org`, so no data was downloaded.

Treat every claim as a draft.
Entries I was less sure of are the Proto-West-Germanic ancestor for *knight* / *Knecht* / *knægt* (`*knehtu`) and the claim that Danish *knægt* was borrowed from Low German.

## Shape

- `pairs`: an English form and a form in one other language (never English), with the shared ancestor as Wiktionary writes it, the current meaning of each, three meaning choices, and a short history in our own words.
  The question is "what does the foreign form mean today?"; the answer is `foreign.meaning`, which `choices` must contain exactly once.
- `gender` (optional, on `foreign` and on odd-set items): the noun's grammatical gender (`m`, `f`, `n`, `c` or `pl`), only in languages that have one.
  Drift tints the word by it, as the Loom does.
  The odd-set generator copies it from the word sheet; the pairs' genders were added by hand and are unreviewed like the rest.
- `oddSets`: four forms of one meaning, each language once, with `odd` naming the language of the one that has a different root or has drifted, and a `reason`.
- `source`: the Wiktionary entries the entry should be checked against.
- `reviewed`: `false` until a person has checked the entry.

`src/drift/schema.ts` (`validateDrift`) validates the whole file and throws an error naming the entry and field.
`src/drift/schema.test.ts` runs it over this file, so a bad edit fails the test suite.

## How to review an entry

1. Open each Wiktionary entry named in `source` (English and the other language).
2. Check the etymology section: the ancestor must match what the entry gives, written the same way, for both words.
   If the two entries give different ancestors, the pair is not a clean cognate pair; fix or remove it.
3. Check the current meaning of each form against the entry's senses, and that the three choices are plausible but only one is right.
4. Check that the history is true and in your own words.
5. Correct the entry, or delete it if you cannot confirm it, then set `"reviewed": true`.
6. Run `npm test`.
