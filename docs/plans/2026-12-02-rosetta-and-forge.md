# Rosetta and Forge

Status: planned

The next two games, built in parallel sessions.
The decision and its reasons are in `docs/adr/2026-12-02-rosetta-and-forge.md`.
Each increment has its own brief in `docs/plans/increments/`; status lives only there.

## The increments

- **G1** Groundwork shared by both games: routes, nav, migration v4, game names, a reusable progress store.
- **RO1** Rosetta texts: licence research and at least two sentence-aligned texts.
- **RO2** Rosetta reader: side by side, tap to hear and highlight.
- **RO3** Rosetta chain game: name the language, then the meaning, then the equivalents.
- **RO4** Rosetta word alignment: research, then tap a word to see its counterparts.
- **FO1** Forge affix data: about 15 shared affix families with examples.
- **FO2** Forge affix game: give each language's base word its affix.
- **FO3** Forge compound data: about 30 native compounds with parts and glosses.
- **FO4** Forge compound riddles: guess the meaning from the parts.
- **FO5** Forge compound builder: assemble the compound from part tiles.

## Order and parallelism

- Start at once, in parallel (no dependencies, no shared files): G1, RO1, FO1, FO3.
- After G1 and RO1: RO2 and RO3, in parallel.
- After G1 and FO1: FO2. After G1 and FO3: FO4. FO2 and FO4 run in parallel.
- After RO2: RO4. After FO4: FO5.
- Mode increments each add one line to their game's screen; a conflict there is resolved by merging `main`.

## Kicking off sessions

Each session acts as orchestrator for one lane, follows `docs/plans/2026-12-01-execution.md` (claiming, finishing, parallel rules) and runs at most two workers with the `brief-worker` skill.
The claim is the branch, so two sessions can't take the same increment.
Paste one of these to start a session:

- **Rosetta session:** "Orchestrate the Rosetta lane in `docs/plans/2026-12-02-rosetta-and-forge.md`. Claim and build the ready RO increments in dependency order; if G1 is still planned and unclaimed, claim it first. Use `/brief-worker` and `/review-gate`. Stop and ask me before any new dependency or contract change outside the briefs."
- **Forge session:** "Orchestrate the Forge lane in `docs/plans/2026-12-02-rosetta-and-forge.md`. Claim and build the ready FO increments in dependency order (FO1 and FO3 can start in parallel at once); if G1 is still planned and unclaimed, claim it first. Use `/brief-worker` and `/review-gate`. Stop and ask me before any new dependency or contract change outside the briefs."

## Needs a person, not a session

- RO1 may need network access to the text sources (for example `unicode.org`, `downloads.tatoeba.org`); approve exact hosts when asked.
- Review the Forge data and Rosetta word links (`reviewed: false`) against Wiktionary and the source texts.
- Try the reader and the games on a phone, especially with Icelandic and Afrikaans on.

## Retro

Hold a retro when G1 and four more of these have merged, and again when both games are done.
