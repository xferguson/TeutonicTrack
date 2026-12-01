# Agent guidelines

Rules for any AI agent (or human) working in this repository.
Project context is in `README.md`.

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
  See `docs/plans/2026-12-01-execution.md`.
- The **orchestrator** briefs workers, reviews their diffs, merges and updates the execution log.
  It alone edits the shared hotspots: `src/main.tsx`, `package.json` and the lockfile, `src/contracts/**`.
- A **worker** works only within the files its brief says it owns, on branch `tt/<increment>-<slug>`.
  It asks the orchestrator for new dependencies or contract changes.

### Review gate (before a PR is marked ready)

The worker self-checks: test-first evidence (the failing run, then the passing one), then `typecheck`, `test`, `build`, and any end-to-end tests touched.

The orchestrator reviews the **diff only**, against this checklist:

- the acceptance criteria in the brief are met;
- Engineering standards hold (DRY, SOLID, robustness);
- tests cover the new behaviour, including the edges;
- nothing outside the files the brief assigns is touched;
- it works offline; it is accessible (tap alternative, labels, reduced motion);
- the docs, ADRs and execution log are updated where needed.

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
