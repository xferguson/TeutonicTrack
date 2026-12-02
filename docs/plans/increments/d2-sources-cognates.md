# D2 Source fetch and cognate grouping

Status: done (PR #20)

Depends on: D1

Lane: data

Branch: tt/d2-sources-cognates

## Files owned

- `scripts/data/sources/** (+ tests)`
- `scripts/data/cognates/** (+ tests)`
- `data/source-cache/ (gitignored)`
- `data/threads/** (draft output only)`

## Goal

Fetch the open sources and group forms that share a Proto-Germanic (or Proto-West-Germanic) ancestor into cognate sets.

## Acceptance criteria

- Fetcher for kaikki.org Wiktionary extracts (English, German, Dutch, Afrikaans, Swedish, Norwegian Bokmål, Danish, Icelandic) and FrequencyWords lists, with an on-disk cache and checksums; reruns are offline.
- Grouping by `inh`/`der` etymology templates pointing at the same Proto-Germanic / Proto-West-Germanic lemma; English counterparts via translation tables.
- Each set ranked by English frequency; non-cognate equivalents kept and flagged `divergent`.
- Unit tests use small fixture extracts committed under `scripts/data/**/fixtures/`, never the network.
- Spot-check: the 14 core words in `data/sample/threads.json` come out grouped correctly.

## Notes

- Network: kaikki.org and the FrequencyWords host may be blocked by the cloud environment; if so, ask the user to allow exactly those hosts (via the environment tools) rather than working around it.
- Large downloads stay out of git (`data/source-cache/`).
