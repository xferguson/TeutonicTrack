# Retro after the second games (Shift Lab and Drift)

Status: done

Run because about 10 increments have merged since the last retro (G0, SL0 to SL4, DR1 to DR3 and the cleanups).

## Inputs

- Issue log: `docs/log/issues/`, especially `2026-12-01-e2e-shared-preview-port.md`.
- ADR: `docs/adr/2026-12-01-second-games.md`.
- Review findings on PRs #30 to #39.

## What recurred

- **Duplicated helpers found at review:** four times.
  The shuffle exists in `detective.ts`, `ForecastBoard.tsx` and `src/drift/round.ts`.
  The drift progress store was written twice until DR3 extracted `progressStore`.
  The e2e seed helper was written twice until SL3 extracted `seed.ts`.
  Reviewers caught each one; none was prevented up front.
- **A brief that caused the bug:** twice.
  The DR2 brief asked the game to emit `roundComplete`, which would have put fake thread ids in the tapestry and journey.
  The SL1 brief asked for thread lookup without saying it must follow the active content source.
  Both were caught in review, but the root cause was the brief.
- **Async data not loaded yet:** twice (SL4 cards not loaded, SL2 first-open state).
  This is the same family as the old settings races.
- **Shared local resources between parallel worktrees:** once (the e2e preview port).
- **Workers asking to weaken a test:** once.
  The sl0 worker stopped and asked, and the answer was a stricter test, not a weaker one.
- **Mutation checks worked:** every game worker ran them, caught real gaps, and added tests for the survivors.

## Proposals for the user

- **Shared shuffle (increment):** one `shuffle` module used by Detective, Forecast and Drift.
- **Typed events for the games (increment):** let Drift and Shift Lab results reach the tapestry and journey without fake thread ids, for example a `gameRoundComplete` event with its own subscriber filter.
- **Brief checklist:** add three questions to the brief template: what events does it emit and who listens, where does its data come from when the content source changes, and what does it do before async data has loaded.
- **Component tests:** vitest runs in a node environment, so screens are only covered by e2e.
  A DOM test environment (a new dependency) would let screens be tested faster.
- **Review the Drift data:** every entry is `reviewed: false`.
  A person should check each against Wiktionary.
- **Progress tracker job (carried over):** still updated by hand after each merge.

## Answers to earlier questions

- Pre-commit hook for `test-results/`: still not needed.
- The review-gate skill now includes the "merge `main` and re-check" step, and it caught the unused-import break between two green PRs.
