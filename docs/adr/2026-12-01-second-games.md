# Shift Lab and Drift are the next games

Status: accepted

## Context

The Loom (the first game) is done on sample data; the full word data waits on a run of the regeneration workflow.
The product vision lists five more modes: Rosetta, Shift Lab, Drift, Forge and Pattern Lens.
Rosetta needs licensed parallel texts and alignment research; Forge needs compound and affix data the pipeline doesn't produce yet; Pattern Lens is marked "later".

## Decision

- Build **Shift Lab** next, then **Drift**, in parallel.
- Shift Lab runs on the rule catalogue (`data/rules/catalogue.json`, 53 rules with examples and counter-examples), so it doesn't wait for pipeline data.
- Drift runs on a small hand-compiled, reviewable data file (`data/drift/drift.json`), marked `reviewed: false` until a person checks each entry.
- One groundwork increment (G0) adds both routes, both nav links and IndexedDB migration v3 (`ruleExposure`, `rulebook`, `drift`) up front, so the game increments never edit the shared hotspots.
- Each game screen is built as a list of modes, so later modes add one entry instead of editing each other's code.
- Results feed the existing scheduler and tapestry through the existing event bus; no change to `LoomScreen.tsx`.

## Consequences

- Shift Lab can ship before the full word data; exposure counting grows richer once pipeline data tags every thread.
- Drift's content is only as good as its review; the `reviewed` flag makes the unchecked entries visible.
- Rosetta, Forge and Pattern Lens stay open; their research tickets remain in `docs/research/`.
