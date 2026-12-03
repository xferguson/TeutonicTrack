# Function-word inventory (D3)

Extracts the closed class of function words from the cached English kaikki.org extract and writes draft `Thread` JSON (`tier: "function"`), one file per subclass.

```sh
node scripts/data/sources/cli.mjs && node scripts/data/function-words/cli.mjs
```

The first command is D2's download (cache in `data/source-cache/`).
The second reads only `kaikki-en.jsonl` from the cache and writes `data/threads/function-<subclass>.json`.
Target-language forms come from the English entries' translation tables, so only the English extract is read.
It reuses D2's JSONL streaming (`../sources/jsonl.mjs`) and entry reduction (`../cognates/entry.mjs`).

Subclasses: pronoun, article, determiner, preposition, conjunction, auxiliary, modal, negation, quantifier, numeral, adverb-time, adverb-place, adverb-manner.
The table that assigns them is `subclasses.mjs`; categories beat part of speech, and the most specific subclass wins.

## Status of the live extraction: UNVERIFIED

`kaikki.org` was blocked in the environment where this was built, so nothing here has run against real Wiktionary data.
Tests use the hand-made fixture in `fixtures/` (see its README).
Before trusting the output, once kaikki.org is reachable:

- check the Wiktionary category names in `subclasses.mjs` against the real extract (negation, quantifier and the time, place and manner adverb categories are the least certain);
- read the CLI's report: words skipped for having no translations, words with no gloss, and plain adverbs no subclass claimed;
- spot-check the 10 function words of `data/sample/threads.json`.

## Known limits

- The first translation listed per language wins; Wiktionary's sense labels (for example singular and plural `you`) are not used to choose.
- Plain adverbs that are not time, place or manner (or negation) are not included.
- Output is a draft; ordering within a subclass is alphabetical, not by frequency.
