# FO4 Forge compound riddles

Status: planned

Depends on: G1, FO3

Lane: UI

Branch: tt/fo4-forge-compound-riddles

## Files owned

- `src/forge/riddle.ts` (+ test): pure riddle choice and judging
- `src/forge/compoundStore.ts` (+ test): progress via `createProgressStore('forge', 'compound', 'forgeCompound')`
- `src/forge/RiddleMode.tsx`
- `src/forge/riddle.css`
- `src/screens/ForgeScreen.tsx` (add one mode entry only)
- `e2e/forge-riddle.spec.ts` (new)

## Goal

Guess a compound's meaning from its parts: *Hand* (hand) + *Schuh* (shoe) → ? (glove).

## Acceptance criteria

- A riddle shows the parts of one compound in an active language, each with its gloss, joined by a "+" (and any linking element shown greyed), then 3 meaning choices.
- A correct answer reveals the whole word (spoken when sound is on), the English word used instead where there is one (*hydrogen* beside *Wasserstoff*), and the note.
  A wrong answer bounces back with no penalty; the reveal follows after two misses.
- One `gameRoundComplete` `{ game: 'forgeCompound', id: <compound id>, correct: <no misses> }` per riddle.
- Order: unseen compounds first, then those answered wrongly (pure, seeded random, tested).
- If no compound is in an active language, say which languages to turn on.
- Tap and keyboard; labelled choices; reduced motion.
- e2e: with German on and a seeded random, solve one riddle.

## Events, data, loading

- Emits `gameRoundComplete` with `game: 'forgeCompound'` through the progress store.
- Data comes from `src/forge/compounds.ts` (static).
- Until the progress store and settings have loaded, show "Loading…" and accept no answers.

## Notes

- Runs in parallel with FO2.
