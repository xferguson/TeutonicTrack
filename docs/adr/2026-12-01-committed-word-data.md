# Generated word data is committed as JSON

Status: accepted

## Context

Content comes from large free sources (Wiktionary via kaikki.org, frequency lists).
Builds should be fast, offline-safe and reproducible.

## Decision

The data pipeline (`scripts/data/`) runs on demand, not on every build.
Its validated output is committed under `data/` with an attribution file.
A manual overrides file is applied last.
A `workflow_dispatch` Action can regenerate the data and open a PR.

## Consequences

- Data changes are reviewable diffs.
- Upstream outages don't break deploys.
- The data must carry CC BY-SA attribution in the repo and the app.
