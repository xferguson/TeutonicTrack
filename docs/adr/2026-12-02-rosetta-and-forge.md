# Rosetta and Forge are the next games

Status: accepted

## Context

The Loom, Shift Lab and Drift are done, and the real word data is being generated in a separate session.
The product vision still lists three modes: Rosetta, Forge and Pattern Lens.
Pattern Lens is marked "later".
Rosetta needs licensed parallel texts; Forge needs affix and compound data that the pipeline does not produce.
The user wants both built in parallel sessions.

## Decision

- Build **Rosetta** and **Forge** next, in parallel sessions.
- One groundwork increment (G1) does the shared wiring once: both routes and nav entries, IndexedDB migration v4 (`rosetta`, `forge`), the new game names on `gameRoundComplete`, and a progress store any game can reuse.
  After G1, no Rosetta or Forge increment edits a shared hotspot.
- Each game screen is a list of modes (as in Shift Lab and Drift), created empty by G1, so mode increments add one entry each and can run in parallel.
- **Rosetta** runs on a small set of bundled, sentence-aligned texts in `data/rosetta/`, chosen after a licence check (RO1).
  Sentence alignment only at first; word alignment is a later research increment (RO4).
- **Forge** runs on two hand-compiled, reviewable data files, like Drift: affix families (FO1) and compounds (FO3), each marked `reviewed: false` until a person checks it.
  Its two lanes (affixes, compounds) share no files after G1.
- Pipeline-generated `affix` and `compound` threads, if they arrive later, are a separate increment; Forge does not wait for them.

## Consequences

- Six or more increments can run at once after G1: RO1, FO1 and FO3 can start even before it.
- Text and data quality depend on review; the `reviewed` flag and the attribution file make that visible.
- Eight nav entries may not fit at 360 px; G1 decides between one line and a games hub, with a test either way.
- Pattern Lens stays open.
