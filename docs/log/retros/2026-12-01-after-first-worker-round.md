# Retro after the first worker round (I2, I3, D1)

Status: done

Run after 5 increments merged (I1, I2, D1, I3, plus I0).

## Inputs

- Issue log: `docs/log/issues/` (automerge on docs-only PRs, reused branch after squash, I1 review findings, settings async races, tracked test artefact).
- ADRs: `docs/adr/`.
- Review findings on PRs #3, #5, #6 and #7.

## Findings by kind

- **Async state races:** twice (I1, I2). Fixed by the `Setting<T>` class. Watch any new async store (cards, journey).
- **Git workflow with squash merges:** twice (stacked branch, and a stale session branch at the start of this round).
  Rule: always start a session by pointing the working branch at `origin/main`.
- **Staging too much:** once (`test-results/`).
- **CI job conditions:** once.

## Answers to the questions

- Pre-commit hook for `test-results/` and `playwright-report/`: not worth it yet (one occurrence, and `.gitignore` plus "stage only owned files" covers it). Revisit if it recurs.
- Brief-to-worker prompt as a skill: yes. Added `.claude/skills/brief-worker/`.
- Review gate as a skill: yes. Added `.claude/skills/review-gate/`.
- Recurring review finding needing a standard: async ordering. Already in `AGENTS.md` robustness; reviewers should name it in the checklist (it is in the review-gate skill's "validated boundaries" line only indirectly), so watch I8.

## Proposals for the user

- Keep two workers per session; this round runs I5 and I8 in parallel.
- Consider a post-merge job that updates the progress tracker, since it is updated by hand after each merge.
