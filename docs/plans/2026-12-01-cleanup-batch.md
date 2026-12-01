# Cleanup batch

Status: planned

A batch of cleanup, refactoring, efficiency and small-bug increments collected from the reviews, the issue log and the retros so far.
Each item has its own brief in `docs/plans/increments/` (C1 to C12), claimed and run like any other increment.

## Order and parallelism

- Start in parallel (no dependencies, no shared files): C1, C2, C6, C7, C8, C10, C12, and C3.
- After C3 (it edits `main.tsx`): C4, C5, C9.
- After C1 and C4: C11.

## What each one fixes

- **C1** One shared shuffle instead of seven copies.
- **C2** One way to seed IndexedDB in e2e instead of several helpers and inline copies.
- **C3** One speaker and the thread list wired from `main.tsx`; fixes duplicate unlock listeners and Forecast's global threads signal.
- **C4** Bugs: a `cardsLoaded` signal (the Fray never frays the first round after load), and "Hard" only after a hint was really shown.
- **C5** Bug: the Loom ignores the chosen journey node after the first thread.
- **C6** Round-end specs use the real tagged sample instead of rewriting the minified bundle.
- **C7** A generic drop target, removing the Fray's `as LangCode` cast.
- **C8** One rule matcher shared by the pipeline and the Transmuter.
- **C9** The phone nav wraps to two lines; Settings briefly says "no voice" before voices load.
- **C10** Language colours defined once.
- **C11** Small feature: game results reach the tapestry and journey through their own typed event.
- **C12** Tooling and docs: tracker ids and counts in `AGENTS.md`, three new brief questions, and a `ready-when-green` script to replace hand-written CI watcher loops.

## Needs a person, not a session

- **Drift data review:** every entry in `data/drift/drift.json` is `reviewed: false`; check each against its Wiktionary `source`.
- **Real word data:** turn on "Allow GitHub Actions to create and approve pull requests", run the Regenerate data workflow, review its draft PR, then flip the content switch in `main.tsx`.
- **Real-device voices:** try iOS Safari and Android Chrome and log results in `docs/research/2026-12-01-tts-voice-coverage.md`, especially the iOS unlock and Icelandic and Afrikaans coverage.
- **Decision: DOM test environment.** Screens are only tested end to end; a DOM environment for Vitest (a new dev dependency) would make screen tests faster.
  Dependencies change only in a dedicated PR, so this needs your yes or no.
- **Decision: progress-tracker job.** The tracker is updated by hand after each merge; a post-merge job could do it.
