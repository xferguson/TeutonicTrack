---
name: brief-worker
description: Brief a subagent worker to build one increment (e.g. /brief-worker i8-cards-storage). Use when an orchestrator spawns a worker for an increment brief in docs/plans/increments/.
---

# Brief a worker for one increment

Argument: the brief file stem, e.g. `i8-cards-storage`.

1. Check it is ready: its `Status:` is `planned` and every `Depends on:` increment is `done` (grep the `Status:` lines in `docs/plans/increments/`).
2. Check the brief answers three questions (the second-games retro found them missing); if not, add the answers to the brief before spawning:
   - What events does it emit, and who listens?
   - Where does its data come from when the content source changes?
   - What does it show before async data has loaded?
3. Spawn one `general-purpose` agent with `isolation: "worktree"` and `run_in_background: true`.
   Never run more than two workers at once.
4. Use this prompt, filling in `<stem>`, `<branch>` (from the brief) and the hotspot warning (name any other running worker that edits the same shared file):

> You are a worker on TeutonicTrack (repo xferguson/TeutonicTrack). Increment: `<stem>`.
> Read `AGENTS.md` and `docs/plans/increments/<stem>.md` first. The brief is your spec; touch only the files it lists, plus new test files.
> 1. Branch `<branch>` from latest origin/main. First commit sets the brief to `Status: in progress`; push; open a DRAFT PR with `gh api repos/xferguson/TeutonicTrack/pulls -F draft=true ...` (`gh pr` is blocked). If the push is refused because the branch exists, stop and report.
> 2. Strict red-green TDD: failing test first, seen failing for the right reason. UI behaviour: write the e2e spec first. Never weaken a test.
> 3. Stage only files you own (never `git add -A`). Run `npm run typecheck`, `npm test`, `npm run build` (plus any e2e). Do not edit package.json or the lockfile.
> 4. Set the brief to `Status: in review`, merge origin/main, push, leave the PR as draft.
> 5. Be economical: no needless re-reads, no long narration.
> 6. Practicalities: a fresh worktree has no node_modules, so run `npm ci --offline`. The full e2e suite takes about 2 minutes, so run it in the background. Run the FULL unit and e2e suites before reporting, never only your own spec. Parallel workers must not share the e2e preview server: run e2e with your own port, e.g. `E2E_PORT=43NN npm run e2e` (pick NN from your increment's number), or you may be testing another worktree's build. Don't use heredocs or long compound Bash commands (the sandbox refuses them, sometimes silently); use short calls and the Write tool. Don't change the accessible name of existing controls; add information as a sibling with `aria-describedby`.
> Commit trailers: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` and the `Claude-Session:` line. PR body ends with the Claude Code attribution lines.
> Final report under 200 words: PR number, what was built, test counts, deviations, risks, and any friction or bugs (for the issue log).

5. When the worker reports, run `/review-gate`.
