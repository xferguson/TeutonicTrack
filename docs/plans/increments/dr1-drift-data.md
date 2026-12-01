# DR1 Drift data

Status: done (PR #31)

Depends on: none

Lane: data

Branch: tt/dr1-drift-data

## Files owned

- `data/drift/drift.json` (new)
- `data/drift/README.md` (new)
- `src/drift/schema.ts` (+ test)
- `src/contracts/drift.ts` (new file)

## Goal

A small, hand-compiled, reviewable set of cognate pairs whose meanings have drifted apart, and odd-one-out sets, for the Drift game.

## Acceptance criteria

- About 20 drift pairs, e.g. deer/Tier, starve/sterben, town/Zaun, hound/Hund, knight/Knecht, sky/sky (Old Norse "cloud"), across at least 5 of the 7 target languages.
  Each pair has: both forms, the language, the shared ancestor (Proto-Germanic or Proto-West-Germanic, written as in Wiktionary), the current meaning of each form, 3 plausible meaning choices, and a 1–2 sentence history in our own words.
- About 8 odd-one-out sets: four related forms where one has drifted in meaning or comes from another root (e.g. Swedish *och* beside and/und/en), with the odd one marked and explained.
- Every entry has a `source` field naming the Wiktionary entry it was checked against, and a `reviewed: false` flag until a person has checked it.
- `src/drift/schema.ts` validates the file at the boundary (languages are `LangCode`s, choices include the answer exactly once, no duplicate ids) and fails loudly naming the entry; tested with good and bad fixtures.
- The data is bundled and precached (imported like `data/sample/threads.json`), so Drift works offline.

## Notes

- `kaikki.org` may still be blocked in the cloud sandbox, so this is curated by hand like the I3 sample; don't present it as generated.
- Later, the pipeline can propose drift candidates (cognates whose English glosses differ), but that is out of scope here.
