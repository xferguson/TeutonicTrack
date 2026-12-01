# Cognate fixtures (hand-made)

These files are HAND-MADE test fixtures, not real kaikki.org or Wiktionary extracts.

- They follow the kaikki.org JSONL shape (see `../entry.mjs` for the fields relied on).
- Every entry carries `"_fixture": "hand-made"` and an `expansion` that says so.
- The etymologies are reconstructions from general knowledge of Germanic historical linguistics, covering the 14 core words in `data/sample/threads.json`.
  They have not been checked against Wiktionary.
- Placeholder ancestors (`ang x`, `non x`, `goh x`, `dum x`) stand in for intermediate stages and are never followed.
- `frequency-en.txt` has invented counts; only the order matters.
- The extra entries (`Heim`, a second `Haus`, the verb `house`) exist to exercise divergent forms, duplicate lemmas and part-of-speech matching.

Do not treat anything here as data for the app.
