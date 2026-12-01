# Agent guidelines

Rules for any AI agent (or human) working in this repository.
Project context is in `README.md`.

## 1. Red-green TDD, always

Every change to behaviour follows red → green → refactor:

- **Red:** write or extend a test that describes the behaviour.
  Run it and watch it fail, for the reason you expect (not a typo or import error).
- **Green:** write the smallest code that makes it pass.
- **Refactor:** clean up with the tests still green.

Bug fixes start with a test that reproduces the bug.
Tests and code are committed together.
Never skip, delete or weaken a test to get to green.

Before pushing, run `npm run typecheck`, `npm test` and `npm run build`.

## 2. Write docs so parallel branches don't conflict

Several branches often edit plans, ADRs and other docs at the same time.
Lay them out so two unrelated edits never touch the same or adjacent lines:

- **One item per file where possible.**
  ADRs live in `docs/adr/`, plans in `docs/plans/`, one file each.
- **Name files by date and slug, not by sequence number.**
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

## 3. Pull requests and merging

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

## 4. CI paths

- **Docs/comments only** (`*.md`, `docs/`, or source changes where every changed line is a comment or blank):
  minimal checks only, done in seconds.
- **Everything else:** typecheck, tests and production build.
- The classifier is `scripts/ci/classify-changes.mjs` (tested).
  When unsure, it chooses full CI.
- Deploys from `main` always run the full test suite, so the fast path can't ship broken code.

## 5. Storage and offline

- All user data is local (IndexedDB, `src/storage/`); there is no backend.
- Schema changes: **append** a migration to `MIGRATIONS` in `src/storage/db.ts`.
  Then extend `TeutonicDB` and `StoreName`, and add the store to `STORES` in `src/storage/backup.ts`.
  Never edit an existing migration: users already have that version.
- The app must stay fully usable offline.
  Anything needed at runtime must be precached by the service worker.
