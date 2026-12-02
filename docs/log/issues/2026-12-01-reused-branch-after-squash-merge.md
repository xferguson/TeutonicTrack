# Reusing a branch after its PR was squash-merged

Pattern: yes (git workflow with squash merges)

## What happened

After PR #1 was squash-merged, the session branch was restarted from `main`.
Pushing then needed the old pre-squash commits merged back in, which caused add/add conflicts in `README.md` and `AGENTS.md`.
A force-push to replace the stale history was blocked by the permission policy.

## Root cause

A squash merge creates a new commit on `main`, so the branch's original commits look unmerged to git.
Any branch stacked on unmerged work (here I1 on top of I0) hits the same problem once the base is squash-merged.

## Fix

- Merged the stale remote history with `--ours` content (no content change).
- For stacked work: keep the stacked branch **unpushed** until its base merges.
  Then `git rebase --onto origin/main <old-base> <branch>` so only its own commits remain.

## Lesson

- Workers branch from `main` only after their dependencies have merged.
- The orchestrator uses a fresh `tt/*` branch per increment instead of reusing merged branches.
