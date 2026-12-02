# Tracer bullet, small increments, orchestrated agents

<<<<<<< HEAD
Status: accepted
=======
Status: accepted, amended by `2026-12-01-parallel-sessions.md` (claims, per-increment briefs, several sessions)
>>>>>>> origin/main

## Context

Work is done mostly by AI agents within usage limits.
Progress must survive an interruption at any point, and tokens must not be wasted.

## Decision

- **Tracer bullet first:** the thinnest end-to-end slice, deployed.
  After that, small increments, one PR each, ordered by value; every merge leaves the live app working.
- **One orchestrator session** briefs workers, reviews their diffs and merges.
- **At most two workers at once,** in two lanes that never touch the same files:
  - the UI lane, worked in sequence;
  - the data lane (`scripts/data/**`, `data/**`).
- **Shared hotspot files** (`src/main.tsx`, `package.json` and the lockfile, `src/contracts/**`) are changed only by the orchestrator.
- **Worker branches** are `tt/<increment>-<slug>`.

## Consequences

- A slower peak rate than wide parallelism, but less merge churn and fewer wasted tokens.
- Contracts must be set before a lane starts work that depends on them.
