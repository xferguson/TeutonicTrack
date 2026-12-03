# Parallel sessions with branch claims

Status: accepted (amends `2026-12-01-tracer-bullet-increments.md`)

## Context

The user wants to start several sessions, each running its own subagents.
Under the first plan, a single orchestrator ran at most two workers, in two lanes, and statuses lived in one execution log.

## Decision

- Each increment has its own brief file in `docs/plans/increments/` holding its status, dependencies and owned files.
  Status is kept only there.
- Any session can orchestrate. It claims an increment by pushing that increment's branch and opening a draft PR.
  A branch name is unique, so the claim is atomic.
- Each session runs at most two workers.
  Parallelism comes from more sessions working on ready increments with disjoint files.
- Rules that keep parallel work conflict-free:
  - per-increment CSS files;
  - new contracts in new files;
  - an event bus so features don't edit `LoomScreen.tsx`;
  - dependency changes only in dedicated PRs.
- The progress tracker artifact mirrors the brief statuses for the user.

## Consequences

- After I3, five increments are ready at once (I4, I5, I7, I8, D2) instead of two lanes.
- A session's first job is to read the briefs and open PRs, not this conversation's history.
- Hotspot conflicts in `LoomScreen.tsx` and `src/main.tsx` are still possible.
  They are kept small and resolved by merging `main`.
