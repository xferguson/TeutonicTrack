# Agent guidelines

Rules for any AI agent (or human) working in this repository.
Project context is in `README.md`.

<<<<<<< HEAD
=======
## Starting or resuming a session

Don't rely on any earlier conversation; the repo holds the state.

1. Read this file, then `docs/plans/2026-12-01-execution.md` (milestones, dependency graph, claiming, resuming).
2. Read the briefs in `docs/plans/increments/` to see what is done, in progress and ready.
3. List open PRs; a draft PR on a `tt/*` branch is an increment someone is working on.
4. Claim a ready increment as the execution plan describes, or continue an abandoned one.
5. Give the user a progress update (below) before starting work.

## Keep statuses in the repo as you go

The repo is the only memory shared between sessions, so every status change is committed when it happens, not at the end:

- **Increment claimed:** set its brief's `Status:` to `in progress` in the claim commit.
- **Increment blocked:** set `blocked: <reason and what would unblock it>`.
- **Increment finished:** set `done (PR #n)` in the same PR, before it is marked ready.
- **Retros, research tickets and ADRs:** keep their `Status:` lines current too (`due`, `in progress`, `done`; `open`, `deferred`, `closed`; `accepted`, `superseded by …`).
- **No PR to carry the change** (e.g. something blocked before any code exists): open a small docs-only PR for it.
- **The tracker** mirrors these statuses; update it in the same step.
- **Before stopping,** a session checks that every brief's status matches the open PRs, and fixes any mismatch.

## Progress updates

The user follows progress through these updates and the tracker, so every session gives them the same way.

### When

- When a session starts or resumes.
- Whenever an increment changes state (claimed, in review, merged, blocked).
- When the session stops.

### What

Start with one bold line, then a short table by milestone, then one or two sentences on what it means.

```markdown
**Progress: 5 of 41 done (12%) · in progress: I4, D2 · in review: I5**

| Milestone | Done | Status |
|---|---|---|
| Foundations | 1 of 1 ✅ | I0 |
| Tracer bullet | 1 of 1 ✅ | I1 |
| A real Loom | 2 of 6 | I2 ✅, I3 ✅, I4 in progress |
| Word data | 1 of 4 | D1 ✅, D2 in progress |
| Learning loop | 0 of 5 | ready: I8 |
```

- Count from the `Status:` lines in `docs/plans/increments/`.
- Say in plain words what the learner can now do on the live site, and what the next milestone unlocks.
  The first game is out when its milestone's increments are done.
- Name anything blocked and what would unblock it.

### The tracker

The progress tracker is a private artifact: https://claude.ai/artifact/WoRD2hrJWPH7SryBkKTuCQ

Keep it in step with the brief statuses using the `ArtifactData` tool:

- Collection `data/progress/increments`.
- One document per increment, id `I0`…`I13`, `D1`…`D4`, `G0`, `SL0`…`SL4`, `DR1`…`DR3`, `C1`…`C12`.
- Fields:
  - `status`: one of `done`, `review`, `progress`, `planned`, `blocked`;
  - `pr`: a number;
  - `claimedBy`: optional, a short session note.
- Read the document first and pass its `version` as `if_version`.
  A failed write means someone else changed it, so re-read and retry.
- If the tracker can't be reached from a session, say so in the update; the brief files remain the source of truth.

>>>>>>> origin/main
## Red-green TDD, always

Every change to behaviour follows red → green → refactor:

- **Red:** write or extend a test that describes the behaviour.
  Run it and watch it fail, for the reason you expect (not a typo or import error).
- **Green:** write the smallest code that makes it pass.
- **Refactor:** clean up with the tests still green.

Bug fixes start with a test that reproduces the bug.
Tests and code are committed together.
Never skip, delete or weaken a test to get to green.

Before pushing, run `npm run typecheck`, `npm test` and `npm run build`.

## Engineering standards

### DRY

- Extract shared code at the second real repetition, not the fifth.
  This covers duplicated logic, magic values and copy-pasted test setup.
- One source of truth for each fact.
  For example, language codes and colours live in one module, and the voice tags in one table.
- Don't abstract on speculation; wait until a second use actually exists.

### SOLID, adapted to a small TS/Preact app

- **Single responsibility:** small modules with one reason to change.
  Pure logic (`round.ts`, geometry, rules) stays separate from UI and I/O.
- **Open/closed:** add behaviour through new modules or data (a new rule, a new game mode) rather than editing stable ones.
- **Liskov / interface segregation:** contracts in `src/contracts/` are small and focused; implementations honour them fully.
  Tests can swap in fakes.
- **Dependency inversion:** features depend on `src/contracts` interfaces (`ContentSource`, `Speaker`, …), not on concrete implementations.
  Wiring happens in one place (`src/main.tsx` or a small composition module).

### Robustness

- Validate untrusted data at boundaries: content JSON, imported backups, stored settings.
  Fail with a clear error rather than half-working.
- No silent failures.
  Catch only what you can handle, and degrade visibly (e.g. no voice → play silently and say so).
- Offline first: nothing at runtime may need the network.
- Handle the edges: zero, one and many items; missing voices; storage refused; reduced motion.

### Refactoring and reuse

- Refactor while green: when a pattern repeats, a test is hard to write, or a module grows past one responsibility.
- Repeated *workflows* (not just code) become skills (`.claude/skills/`) or hooks.
  Propose them at retros.
- Prefer deleting code to adding it.

## Write docs so parallel branches don't conflict

Several branches often edit plans, ADRs and other docs at the same time.
Lay them out so two unrelated edits never touch the same or adjacent lines:

- **One item per file where possible.**
  ADRs live in `docs/adr/`, plans in `docs/plans/`, one file each.
- **Name files by date and slug, not by sequence number.**
  This applies to ADRs, plans, research, the issue log and retros.
  Use `docs/adr/2026-12-01-local-storage.md`, not `0007-local-storage.md`.
  Two branches will both pick "the next number"; they won't pick the same slug.
- **Put status on its own line, with blank lines around every item.**
  Changing one item's status must not touch the lines of its neighbours:

  ```markdown
  ### Sound-shift drills

  Status: in progress

  ### Shared-vocabulary deck

  Status: planned
  ```

- **No status tables or packed checklists.**
  A row or checkbox in a dense block conflicts with every edit to nearby rows.
- **Don't renumber.** Avoid numbered lists that shift when an item is inserted.
  Use bullets or stable IDs instead.
- **Don't keep hand-maintained indexes or "last updated" lines.**
  Every branch edits them and they always conflict.
  Rely on directory listings instead.
- **One sentence per line** in prose, so an edit changes only the lines it touches.
- **New items go in their logical place, not always at the end.**
  Appending everything to the bottom of a shared file makes the end a conflict hotspot.

## Process

### Increments and roles

- Work is split into small increments, each one PR that leaves the live app working.
<<<<<<< HEAD
  See `docs/plans/2026-12-01-execution.md`.
- The **orchestrator** briefs workers, reviews their diffs, merges and updates the execution log.
  It alone edits the shared hotspots: `src/main.tsx`, `package.json` and the lockfile, `src/contracts/**`.
- A **worker** works only within the files its brief says it owns, on branch `tt/<increment>-<slug>`.
  It asks the orchestrator for new dependencies or contract changes.
=======
  See `docs/plans/2026-12-01-execution.md` and the briefs in `docs/plans/increments/`.
- Any session can be an **orchestrator**.
  It claims increments (the branch is the claim), briefs workers from the increment's brief, reviews their diffs, merges, and updates the brief status and the tracker.
  It runs at most two workers (subagents) at a time; more parallelism comes from more sessions.
- A **worker** works only within the files the brief says it owns, on the increment's branch.
- **Shared hotspots** change only as the execution plan's conflict rules allow:
  `src/main.tsx`, `package.json` and the lockfile, existing files in `src/contracts/`, `src/screens/LoomScreen.tsx`.
>>>>>>> origin/main

### Review gate (before a PR is marked ready)

The worker self-checks: test-first evidence (the failing run, then the passing one), then `typecheck`, `test`, `build`, and any end-to-end tests touched.

The orchestrator reviews the **diff only**, against this checklist:

- the acceptance criteria in the brief are met;
- Engineering standards hold (DRY, SOLID, robustness);
- tests cover the new behaviour, including the edges;
- nothing outside the files the brief assigns is touched;
- it works offline; it is accessible (tap alternative, labels, reduced motion);
<<<<<<< HEAD
- the docs, ADRs and execution log are updated where needed.
=======
- the brief's `Status:` line, docs and ADRs are updated where needed.
>>>>>>> origin/main

### Decisions, issues, retros

- **ADRs:** record each significant decision as `docs/adr/YYYY-MM-DD-slug.md`.
  Sections: Status, Context, Decision, Consequences.
  Never delete an ADR; mark it `Status: superseded by …`.
- **Issue log:** record each bug found, repeated friction or recurring review finding as `docs/log/issues/YYYY-MM-DD-slug.md`.
  Write down what happened, the root cause, the fix, and whether it is a pattern (`Pattern: yes/no`).
- **Retro:** after every 4 merged increments and at each milestone, re-read the ADRs and the issue log.
  Write `docs/log/retros/YYYY-MM-DD-slug.md`, proposing skills, hooks, abstractions, refactors or ADR revisions.
  Proposals go to the user and become increments of their own.

## Pull requests and merging

- Work on a branch and open a PR into `main`.
  A draft PR is never auto-merged; mark it ready for review when the work is done.
- **CI passing on a ready PR merges it automatically** (squash), then deploys to GitHub Pages.
  This is handled by the `automerge` job in `.github/workflows/ci.yml`.
- **When the user says a change needs their approval, add the `needs-approval` label**
  (or keep the PR in draft).
  Auto-merge skips labelled PRs.
  Removing the label re-runs CI, which then merges the PR.
- Merge conflicts with `main`: merge `main` into the branch, resolve, push.
  Don't rewrite history on a shared branch.

## CI paths

- **Docs/comments only** (`*.md`, `docs/`, or source changes where every changed line is a comment or blank):
  minimal checks only, done in seconds.
- **Everything else:** typecheck, tests and production build.
- The classifier is `scripts/ci/classify-changes.mjs` (tested).
  When unsure, it chooses full CI.
- Deploys from `main` always run the full test suite, so the fast path can't ship broken code.

## Storage and offline

- All user data is local (IndexedDB, `src/storage/`); there is no backend.
- Schema changes: **append** a migration to `MIGRATIONS` in `src/storage/db.ts`.
  Then extend `TeutonicDB` and `StoreName`, and add the store to `STORES` in `src/storage/backup.ts`.
  Never edit an existing migration: users already have that version.
- The app must stay fully usable offline.
  Anything needed at runtime must be precached by the service worker.
