# C12 Process and docs tidy-up

Status: done (PR #44)

Depends on: none

Lane: docs and tooling

Branch: tt/c12-process-and-docs

## Files owned

- `AGENTS.md` (tracker id list and the "all 17 done" line only)
- `docs/plans/2026-12-01-execution.md` (the increment count only)
- `.claude/skills/brief-worker/SKILL.md`, `.claude/skills/review-gate/SKILL.md`
- `scripts/dev/ready-when-green.sh` (new)

## Goal

Small fixes to the way sessions work, mostly to save time and tokens.

## Acceptance criteria

- `AGENTS.md` tracker ids include the new increments (G0, SL*, DR*, C*), and the progress text no longer assumes 17 increments.
- The brief template asks three questions found missing in the last retro: what events does it emit and who listens; where does its data come from when the content source changes; what does it show before async data has loaded.
- `scripts/dev/ready-when-green.sh <pr>`: waits for `CI passed` on the PR's **current** head SHA and then marks it ready; the review-gate skill uses it instead of hand-written loops.
  It must re-read the head SHA each poll, since an earlier watcher once reported green for a superseded commit.
