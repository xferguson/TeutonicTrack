# The word sheet is the first real content

Status: accepted

## Context

The app still plays the 24-thread sample.
The generated catalogue (D2–D4, from Wiktionary) has never been run against real data, so `data/threads/` is empty.
The user's word sheet (D5) now gives 2,276 words in all eight languages, ordered for the Journey.
The user asked for the games to make full use of it.

## Decision

- The sheet becomes the content the app serves: W1 turns it into `data/threads/*.json`, and W3 switches `src/main.tsx` to `pipelineSource`.
- The Journey follows the sheet's themed branches (W2), not the single chain `buildGraph` makes today.
- The D4 Wiktionary build stays, but it must not delete or overwrite the sheet's files.
  When it is run for real, its cognates are added to the sheet's threads (matched on English meaning) instead of replacing them.
- The three drafted languages are shown to the learner as unreviewed (W5).

## Consequences

- The Loom, Fray and Shift Lab gain about 2,300 threads; Drift gains odd-one-out candidates (W9).
- Thread and node ids change; W1 reuses sample ids where the meaning matches, and W3 makes sure old progress doesn't break the app.
- Sound-rule tags now come from tagging the sheet, so their quality depends on W4.
