# Retro after word-sheet wave one

Status: done

Run because four increments have merged since the last retro: W2, W5, W6 and W7 (with W1 close behind).

## Inputs

- Issue log: `docs/log/issues/2026-12-02-generated-data-order.md`, `docs/log/issues/2026-12-02-word-sheet-slips.md`.
- ADRs: `docs/adr/2026-12-02-word-sheet-is-first-content.md`, `docs/adr/2026-12-02-drafted-translations.md`.
- Review findings on PRs #60 to #64.

## What went well

- Five workers ran at once with no file conflicts: the briefs' "files owned" lists held.
- The shared formats fixed in the plan let W1 and W2 be built against fixtures and still fit together.
- Every worker reported red-then-green evidence, and the full unit suite stayed green on every branch.

## What recurred

- **Generated data built from stale inputs:** W1 and W6 both generate from `data/words/`, which W7 changes.
  See the issue log entry; the orchestrator fixed it by ordering merges and regenerating by hand.
- **Shell friction in worktrees:** three of five workers hit refused compound Bash commands (`cd … && git …`, heredocs).
  The `brief-worker` prompt already warns about this; it still cost each worker a retry.
- **Assertions on an exact accessible description:** W5 had to edit `e2e/audio.spec.ts` (outside its files) because adding a second `aria-describedby` id changes the whole description string.
  Any later increment that describes a language toggle will hit the same thing.

- **Auto-merge races between ready PRs:** W2's auto-merge failed with "Base branch was modified" because W5 merged seconds earlier.
  The orchestrator merged `main` into W2, reran the checks and pushed; the next CI run merged it.

## Review findings

- W1: node file names hold two digits, so a branch with 100 nodes would produce files the `build.mjs` guard does not recognise.
  The longest branch has 75 nodes today; W1 now fails loudly past 99.
- W1: 22 English words are shared with no sense or part of speech to tell them apart (*glass*, *calf*, *bridge*, …) and get numbered clues such as `glass (2)`.
  These need a sense in the sheet or the corrections overlay.

## Proposals for the user

- **One data pipeline command (fold into W3):** W3 already adds the `data:*` npm scripts; add `data:all` that runs words → threads → review export in order, and say in `data/words/README` to run it after any change to `data/source/`.
- **Freshness test for the review sheets (small increment):** like W1's test, compare the committed `data/review/*.csv` to a fresh export, so a stale sheet fails CI instead of relying on merge order.
- **"Generated from" edges in plans (process):** when two increments in the same wave write and read the same generated data, the plan names the merge order.
- **Senses for the 22 numbered twins (data):** add them through `data/source/corrections.csv` once the user confirms each meaning.
- **Auto-merge retry (small CI increment):** when the merge call fails because the base moved, have the `automerge` job update the branch from `main` (the update-branch API) so CI reruns and merges, instead of failing and waiting for a person.
- **e2e helper for descriptions (later):** assert that a description *contains* the expected text with a helper, rather than matching the whole string, where more than one source adds to it.
