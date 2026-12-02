# Retro after the word-sheet milestone

Status: done

Run at the close of the W1 to W10 milestone.

## Inputs

- PRs #60 to #71.
- The wave-one retro: `docs/log/retros/2026-12-02-word-sheet-wave-one.md`.
- Issue log: `docs/log/issues/2026-12-02-e2e-reload-before-save.md`, `docs/log/issues/2026-12-02-loom-jump-before-journey-loaded.md`, `docs/log/issues/2026-12-02-ready-when-green-early-head.md`.

## What recurred

- **Generated-data merge order:** W4 and W8 both regenerated `data/threads`, and W4 had to regenerate on merge.
- **Auto-merge races:** "Base branch was modified" happened three more times.
- **Flaky e2e from async saves:** tests acted before a store had saved or loaded.
- **Hotspot edits implied by a brief:** tile tinting needed an edit to `LoomScreen.tsx`, which the W8 brief implied but the hotspot rule forbade.

## Proposals for the user

### Auto-merge retry via update-branch

Status: proposed (carried over)

### Review-sheet freshness test

Status: proposed (carried over)

### Briefs that need a hotspot edit say so explicitly

Status: proposed

### Decision: W10 sound-node unlock threshold

Status: needs decision

The brief's "core node holding at least 3 of the rule's threads" yields 6 sound nodes on the real data.
A threshold of 2 would yield about 35.
The constant is `UNLOCK_THREADS` in `src/journey/soundNodes.ts`.

### Senses for numbered-twin English clues

Status: proposed

22 English clues are numbered twins (`glass (2)` and similar).
They need senses via `data/source/corrections.csv`.

### Review W9's weak odd sets

Status: proposed

Three sets look weak: `sheet-to-bring`, `sheet-yard` and `sheet-cloakroom`.
