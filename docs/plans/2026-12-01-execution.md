<<<<<<< HEAD
# Execution log

The work is split into small increments, and each one ships playable value.
How increments are run and reviewed is described in `AGENTS.md` (Process) and `docs/adr/2026-12-01-tracer-bullet-increments.md`.
Each increment has its own heading and `Status:` line (planned / in progress / in review / done / blocked).
Update only the increment you are working on.

## M0 — Foundations

### I0 Planning record

Status: in progress

Planning docs, ADRs, research tickets, engineering standards and process in `AGENTS.md`.

## M1 — Tracer bullet

### I1 Tracer bullet

Status: planned

Covers:

- Preact + signals; `src/contracts/`.
- A hash router with placeholder screens for Loom, Settings, Journey and Tapestry.
- One triangle round (house / Haus / huis), played by tap-tap and judged by `src/loom/round.ts`.
- A minimal speaker and a stored sound setting.
- An end-to-end test in CI.

Exit: playable on a phone at the live URL.

## M2 — A real Loom (UI lane)

### I2 Polygon N = 2–8 and language toggles

Status: planned

### I3 Sample content (about 20 threads, all 8 languages)

Status: planned

### I4 Manuscript theme

Status: planned

### I5 Drag and hints

Status: planned

### I6 Round end (knot, spoken set, Why?)

Status: planned

### I7 Robust audio and voice availability

Status: planned

## Data lane

### D1 Sound-rule engine

Status: planned

### D2 Source fetch and cognate grouping

Status: planned

### D3 Function-word extraction

Status: planned

### D4 Output, overrides and regeneration Action

Status: planned

## M3 — Learning loop (UI lane)

### I8 Cards (FSRS) and storage migration v2

Status: planned

### I9 Journey map

Status: planned

### I10 Tapestry view

Status: planned

### I11 Fray build tier

Status: planned

### I12 Switch to pipeline data

Status: planned
=======
# Execution plan

How the first playable game (the Loom MVP) gets built.
Each increment is one small PR that leaves the live app working.

Each increment has its own brief in `docs/plans/increments/`.
The brief holds the increment's status, dependencies, files owned and acceptance criteria.
Status lives only in that file, so parallel sessions never edit the same lines.

## Milestones

- **Foundations:** I0.
- **Tracer bullet:** I1.
- **A real Loom:** I2, I3, I4, I5, I6, I7.
  When it is done, the Loom is a real game played with sample words.
- **Word data:** D1, D2, D3, D4, and D5 (the user's word sheets).
  This runs alongside the other milestones.
- **Word-sheet content:** W1 to W10, putting the sheet's 2,276 words into the games.
  See `docs/plans/2026-12-02-word-sheet-content.md` for the waves and shared formats.
- **Learning loop:** I8, I9, I10, I11, I12.
  When it is done, the first game is out.
- **Second games:** G0, then Shift Lab (SL1, SL2, SL3, SL4) and Drift (DR1, DR2, DR3).
  G0 does the shared routes and storage once; after that the two games run in parallel sessions without touching each other's files.
  Decided in `docs/adr/2026-12-01-second-games.md`.
- **Cleanup batch:** C1 to C12, refactors and small bugs collected from reviews and retros.
  See `docs/plans/2026-12-01-cleanup-batch.md`.
- **Rosetta and Forge:** G1, then Rosetta (RO1, RO2, RO3, RO4) and Forge (FO1, FO2, FO3, FO4, FO5) in parallel sessions.
  See `docs/plans/2026-12-02-rosetta-and-forge.md`; decided in `docs/adr/2026-12-02-rosetta-and-forge.md`.

## Dependency graph

```mermaid
graph LR
  I3 --> I5 --> I6
  I5 --> I11
  I8 --> I9
  I8 --> I10
  I8 --> I11
  D1 --> D2 --> D3
  D2 --> D4
  D3 --> D4
  D4 --> I12
  D5 --> W1
  D5 --> W7
  W1 --> W3
  W2 --> W3
  W1 --> W4
  W1 --> W8
  W1 --> W9
  W4 --> W9
  W2 --> W10
  W4 --> W10
  I8 --> I12
  I9 --> I12
  I3 --> I4
  I3 --> I7
  I3 --> I8
  G0 --> SL1 --> SL2
  SL2 --> SL3
  SL2 --> SL4
  G0 --> DR2
  DR1 --> DR2 --> DR3
  C3 --> C4
  C3 --> C5
  C3 --> C9
  C1 --> C11
  C4 --> C11

  G1 --> RO2
  G1 --> RO3
  RO1 --> RO2 --> RO4
  RO1 --> RO3

  G1 --> FO2
  G1 --> FO4
  FO1 --> FO2
  FO3 --> FO4 --> FO5
```

An increment is **ready** when its status is `planned` and every increment it depends on is `done`.
Work out what is ready from the brief files; this file doesn't keep a list.

## Running increments in parallel

Several sessions can work at once.
Each session acts as orchestrator for the increments it claims and runs at most two workers (subagents) at a time.

### Claiming an increment

The claim is the branch.
A branch name can only be pushed once, so two sessions can't claim the same increment.

1. Pick a ready increment.
2. Create its branch from `main` (the name is in the brief: `tt/<id>-<slug>`).
   In that branch, set the brief's `Status:` line to `in progress`.
3. Push the branch and open a **draft** PR at once.
   If the push fails because the branch exists, someone else has it: pick another.
4. Update the progress tracker (see `AGENTS.md` § Progress updates).

### Finishing an increment

1. Run the review gate (`AGENTS.md` § Process).
2. Set the brief's status to `done (PR #n)` in the same PR.
3. Mark the PR ready; CI merges it.
4. Update the tracker.

### Keeping parallel work conflict-free

- Each brief lists the files the increment owns.
  Touch nothing else, except to merge `main` in.
- New styles go in a new CSS file owned by the increment, never in a shared stylesheet.
- New contracts go in a new file under `src/contracts/`, owned by the increment that introduces it.
  Editing an existing contract needs its own small PR first.
- New features subscribe to events from `src/app/events.ts` (from I8) instead of editing `LoomScreen.tsx`.
- `package.json` and the lockfile change only in a dedicated small PR.
  The known dependencies for the MVP are already installed.
- `src/main.tsx` changes are one-line wiring changes.
  Resolve conflicts by merging `main`.

## Resuming after an interruption

1. List open PRs (`gh api repos/xferguson/TeutonicTrack/pulls`).
   A draft PR on a `tt/*` branch is an increment in progress.
2. If its branch shows no recent activity and its session is gone, continue it:
   check out the branch, read the brief and the PR body, and finish.
3. Otherwise, pick a ready increment and claim it.
>>>>>>> origin/main

## Retro checkpoints

Held after every 4 merged increments and at each milestone.
<<<<<<< HEAD
Each retro gets its own file, `docs/log/retros/YYYY-MM-DD-slug.md`.
=======
Each retro is its own file, `docs/log/retros/YYYY-MM-DD-slug.md`.
>>>>>>> origin/main
