# Test artefact committed despite .gitignore

Pattern: no (one-off, but cheap to guard)

## What happened

`test-results/.last-run.json` ended up tracked on `main`, even though `.gitignore` lists `test-results/`.
Every e2e run then showed it as modified.

## Root cause

A worker staged everything with `git add -A` while the file was already tracked from an earlier commit.
Ignore rules don't apply to files that are already tracked.

## Fix

Untracked in I3 (`git rm --cached`).

## Lesson

Workers should stage only the files they own.
A retro may propose a pre-commit hook that refuses `test-results/` and `playwright-report/`.
