# Write Danish in lowercase, as modern Danish does

Status: accepted

## Context

Danish capitalised every noun until the 1948 spelling reform, and the user's sheet still does (*Hus*, *om Aftenen*, *en Amerikaner*).
Modern Danish capitalises only proper names, so the sheet taught a spelling no Danish reader uses today.
The capitals also made Danish look like German on the Loom, where the point is to see how the languages really differ.

## Decision

- When the words load, every Danish form is lowercased, nouns and the nouns inside adverb phrases alike.
- Proper names keep their capitals.
  In the sheet these are the countries and continents: the rows of `countries_and_peoples` whose English is not "a …" or "an …".
- Nationality words are common nouns in Danish and are lowercased (*en amerikaner*, *en dansker*).
- The rule lives in `scripts/data/danish-case.ts`; the user's sheet stays unchanged.
- *De Forenede Stater* is set in `alignment.csv`, because the sheet wrote the proper name *de forenede Stater*.

## Consequences

- About 1,260 Danish cells change case; no sound-rule tag changes, because the tagger ignores case.
- A new proper name outside `countries_and_peoples` would be lowercased; a test fails if any capital is left outside proper names, but not if a capital is lost, so such a word needs a case of its own.
