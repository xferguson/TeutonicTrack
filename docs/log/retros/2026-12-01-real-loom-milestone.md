# Retro at the "A real Loom" milestone

Status: done

Run because the milestone is complete (I2 to I7) and 7 increments have merged since the last retro (I4, I5, I6, I7, I8, I9, I10).

## Inputs

- Issue log: `docs/log/issues/`, especially `2026-12-01-round-two-worker-findings.md`.
- ADRs: `docs/adr/`.
- Review findings on PRs #11, #12, #14, #15, #16, #17 and #19.

## What recurred

- **Green on a narrow test set, red in CI:** twice (I7 label change, I5 timing flake).
  The skills now say to run the full suites, but a skill is a reminder, not a check.
- **Module-level or screen-level subscriptions:** three times.
  I8 starts card scheduling from `LoomScreen`, I9 starts the journey store and I10 starts the tapestry store when their screens are imported.
  Each worker did this because `main.tsx` was off limits.
- **Merge interactions between green PRs:** once.
  I9 and I10 each replaced one placeholder route, so after both merged the `Placeholder` import was unused and typecheck failed.
  Neither PR could have seen it alone.
- **Duplicated test helpers:** once.
  The fake speech setup exists in `e2e/audio.spec.ts` and again in `e2e/roundEndSetup.ts`.
- **A fact defined twice:** once.
  Pigment colours live in `pigments.ts` and `tokens.css`, guarded by a test.

## Proposals for the user

- **Composition module (increment):** add `src/app/start.ts` that starts card scheduling, the journey and the tapestry in one place, called once from `main.tsx`.
  This follows the AGENTS rule that wiring happens in one place and removes three side effects at import time.
- **Shared e2e helpers (increment):** extract `fakeSpeech` into `e2e/support/` and use it in both specs.
  This is the second real repetition, so it is due.
- **Review-gate step (done in this PR):** after merging `main` into a branch, run typecheck, tests and build before marking it ready.
- **Single source for pigments (later):** generate `tokens.css` from `pigments.ts` in a build step, once `main.tsx` or the Vite config can take that change.
- **Tracker update (carried over):** a post-merge job that updates the progress tracker, since it is still updated by hand.
- **Network allowlist (decision for the user):** `kaikki.org` blocks the live part of D2.
  Allowing it in the environment's network settings would let the data lane be checked against real extracts.

## Answers to the last retro's questions

- Pre-commit hook for `test-results/`: still not needed; it has not recurred.
- Skills: `brief-worker` and `review-gate` were used for every increment this round.
