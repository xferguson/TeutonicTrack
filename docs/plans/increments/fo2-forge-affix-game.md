# FO2 Forge affix families game

Status: planned

Depends on: G1, FO1

Lane: UI

Branch: tt/fo2-forge-affix-game

## Files owned

- `src/forge/affixRound.ts` (+ test): pure round building and judging
- `src/forge/affixStore.ts` (+ test): progress via `createProgressStore('forge', 'affix', 'forgeAffix')`
- `src/forge/AffixMode.tsx`
- `src/forge/affix.css`
- `src/screens/ForgeScreen.tsx` (add one mode entry only)
- `e2e/forge-affix.spec.ts` (new)

## Goal

Build one word across languages with the same affix: given English *darkness* and the base word in each active language, give each base its affix and watch *Dunkelheit*, *donkerheid* and *mörkhet* form.

## Acceptance criteria

- A round is one example from one family: English base and derived form shown as the clue, then one row per active language that the example covers, showing the base form.
- For each row the learner picks the affix from tiles: the right one, plus 2 or 3 distractors drawn from other families of the same `kind` in that language.
- A correct pick reveals the stored `derived` form (spelling changes highlighted), speaks it when sound is on, and glints the affix.
  A wrong pick bounces back with no penalty; after two misses, a hint names the family's meaning.
- A `divergent` language in the family is shown at the end as "Swedish uses -skap here" with a short note.
- One `gameRoundComplete` `{ game: 'forgeAffix', id: <family>:<example>, correct: <no misses> }` per round.
- Family order: prefer families not yet met, then those answered wrongly (pure, seeded random, tested).
- If no example covers an active language, say which languages to turn on (as Drift does).
- Tap and keyboard; labelled tiles; reduced motion.
- e2e: with German and Dutch on and a seeded random, finish one affix round.

## Events, data, loading

- Emits `gameRoundComplete` with `game: 'forgeAffix'` through the progress store.
- Data comes from `src/forge/affixes.ts` (static); the content source does not affect it.
- Until the progress store and settings have loaded, show "Loading…" and accept no answers.

## Notes

- Use the shared `shuffle` and `src/lib/random.ts`.
- Runs in parallel with FO4.
