# Review gate for every increment

Status: accepted

## Context

Agents write most of the code.
Quality has to be checked the same way every time, without re-reading the whole repo.

## Decision

Before a PR is marked ready, two checks happen.

- **The worker self-checks:** red-green TDD evidence, then `typecheck`, `test`, `build`, plus any end-to-end tests touched.
- **The orchestrator reviews the diff only,** against the checklist in `AGENTS.md` § Process.
  It uses the `code-review` skill at medium effort or a reviewer agent briefed with that checklist.

Findings go back to the same worker; once review passes, CI auto-merges the PR.

## Consequences

- Review findings that recur are logged in `docs/log/issues/`.
  Retros turn them into standards, skills or hooks.
