# Word data

The word lists are committed so that builds are offline and reproducible (`docs/adr/2026-12-01-committed-word-data.md`).

## Layout

- `source/` holds the user's sheets and our drafted translations, with provenance in `source/SOURCES.md`.
- `words/words.json` is every word with a form in all eight languages.
- `words/frequency.json` holds Zipf frequencies per word and language.
- `words/branches.json` is the Journey order: branches (themes) of nodes (8–15 words each).

## Regenerating

Run these in order.
Each writes one file under `words/`.

```bash
npm run data:words
```

```bash
pip install wordfreq
npm run data:frequency
```

```bash
npm run data:branches
```

The order follows `docs/adr/2026-12-02-frequency-weighted-journey-order.md`.
