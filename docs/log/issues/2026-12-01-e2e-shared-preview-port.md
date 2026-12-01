# Parallel e2e runs shared one preview server

Pattern: yes (shared local resources between parallel worktrees)

## What happened

A worker's first full e2e run showed 55 unexplained failures; a rerun passed.
Several workers ran the e2e suite in separate worktrees at the same time.

## Root cause

`playwright.config.ts` used the fixed port 4173 with `reuseExistingServer` outside CI.
A second run reused the first run's preview server, which served a different worktree's build.
That can fail, or worse pass, against code that isn't the branch under test.
CI is not affected: each job has its own machine.

## Fix

The port now comes from `E2E_PORT` (default 4173).
The `brief-worker` skill tells workers to set their own port.

## Lessons

- Any shared local resource (port, cache, temp dir) needs a per-worktree setting once sessions run in parallel.
- An unexplained failure that "went away on rerun" needs a root cause, not a shrug.
