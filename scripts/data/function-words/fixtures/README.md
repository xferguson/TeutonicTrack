# Function-word fixtures (hand-made)

`en.jsonl` is a HAND-MADE test fixture, not a real kaikki.org or Wiktionary extract.

- It follows the kaikki.org JSONL shape (see `../entry.mjs` for the fields relied on).
- Every entry carries `"_fixture": "hand-made"`.
- The category names (for example `English modal verbs`) are best knowledge of Wiktionary's naming and have NOT been checked against the real extract.
- It holds the 10 function words in `data/sample/threads.json` (`and`, `I`, `you`, `we`, `what`, `who`, `not`, `in`, `with`, `be`), plus edge cases:
  - `can` (modal and auxiliary), `that` (pronoun and conjunction), `the` (article), `three`, `many`, `now`, `here`, `quickly`;
  - `perhaps` (a plain adverb, so unclassified), `of` (no gloss), `unto` (no translations), `house` (not a function word);
  - `can`, `that`, `the` and others have translations in only some languages.

Do not treat anything here as data for the app.
