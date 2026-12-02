# Data sources and cognate grouping (D2)

The pipeline runs on demand, in two steps. Output is a draft; the committed data comes later.

```sh
node scripts/data/sources/cli.mjs && node scripts/data/cognates/cli.mjs
```

The first command downloads into `data/source-cache/` (gitignored) and records a SHA-256 beside each file.
Reruns verify the checksums and make no network requests.
The second reads only the cache and writes `data/threads/draft-cognates.json`.

## Status of the live fetch: UNVERIFIED

The kaikki.org extract URLs (`urls.mjs`) follow the site's published naming convention, but `kaikki.org` was blocked in the environment where this was built.
The live download, and the real extracts' fields, have NOT been exercised.
All tests use a fake `fetch` and hand-made fixtures (`../cognates/fixtures/`, see its README).
The FrequencyWords URL on `raw.githubusercontent.com` was checked and returns `word count` lines.

Once kaikki.org is reachable, run the command above and then check:

- the downloads complete (several GB for English) and the checksums are recorded;
- the cognate step finishes, and `data/threads/draft-cognates.json` groups the 14 core words as `scripts/data/cognates/spot-check.test.ts` expects;
- the `lang_code` of each file matches its language (a mismatch fails loudly; Norwegian Bokmål is assumed to be `nb`).

Pin the digests via the `pins` option of `fetchSources` once they are known, so a changed extract is noticed.

## Known limits

- Only `inh`, `der`, `inh+` and `der+` templates whose first argument is the entry's own language are read.
- Ancestors are followed only through languages that are loaded (for example Afrikaans to Dutch).
  Old Norse, Old High German and so on are not loaded, so an entry must cite a Proto-Germanic or Proto-West-Germanic template itself, or descend from one that does.
- Translations are matched by exact word and part of speech.
