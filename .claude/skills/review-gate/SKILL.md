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
6. When clean and CI is green: set the brief to `done (PR #n)` in that PR, mark it ready (`gh api repos/xferguson/TeutonicTrack/pulls/<n>/ccr/ready_for_review -X POST`), and update the tracker.
