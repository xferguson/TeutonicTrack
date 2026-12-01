---
name: review-gate
description: Run the review gate on a worker's PR (diff only) against the AGENTS.md checklist, fix findings, then mark ready. Use after a worker reports an increment is in review.
---

# Review gate

Argument: PR number.

1. Fetch the diff only: `gh api repos/xferguson/TeutonicTrack/pulls/<n> -H 'Accept: application/vnd.github.diff'`.
   Do not re-read the whole repo.
2. Run `/code-review medium` on the branch.
3. Check the `AGENTS.md` § Review gate checklist:
   - acceptance criteria in the brief are met;
   - DRY, SOLID, robustness (validated boundaries, no silent failures, edge cases: zero, one, many);
   - tests cover new behaviour, written first;
   - only files the brief owns are touched, and no tracked `test-results/` or `playwright-report/`;
   - offline, accessible (tap alternative, labels, reduced motion);
   - brief status and docs updated.
4. Send findings back to the same worker with SendMessage (cheaper than a new agent), or fix small ones directly.
5. Log recurring or notable findings in `docs/log/issues/YYYY-MM-DD-slug.md` (what, root cause, fix, `Pattern:`).
6. If `main` moved since the worker last merged it (another PR landed), merge `main` into the branch and run `npm run typecheck`, `npm test` and `npm run build` before marking ready: two green PRs can break each other (for example an import that becomes unused).
7. When clean and CI is green: set the brief to `done (PR #n)` in that PR, mark it ready with `scripts/dev/ready-when-green.sh <n>` (it waits for `CI passed` on the PR's current head SHA, then marks it ready; don't hand-write polling loops), and update the tracker.
