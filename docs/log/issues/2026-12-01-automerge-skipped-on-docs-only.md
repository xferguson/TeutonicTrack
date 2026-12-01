# Auto-merge skipped on docs-only PRs

Pattern: yes (GitHub Actions job conditions)

## What happened

PR #2 (docs only) passed CI, but the Auto-merge job was skipped and the PR stayed open.

## Root cause

On a docs-only change the `full` job is skipped.
A job whose `if:` has no status function gets an implicit `success()`.
That requires every upstream job, including indirect ones, to have succeeded, and a skipped one doesn't count.
`ci-ok` already used `!cancelled()`; `automerge` did not.

## Fix

`automerge` now has `if: !cancelled() && needs.ci-ok.result == 'success' && …`.

## Lesson

Any job downstream of a conditionally skipped job needs an explicit status function in its `if:`.
It should check the result of the specific job it depends on.
