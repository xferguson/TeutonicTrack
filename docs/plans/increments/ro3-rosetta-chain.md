# RO3 Rosetta chain game

Status: planned

Depends on: G1, RO1

Lane: UI

Branch: tt/ro3-rosetta-chain

## Files owned

- `src/rosetta/chain.ts` (+ test): pure puzzle building and step judging
- `src/rosetta/store.ts` (+ test): progress via `createProgressStore('rosetta', 'chain', 'rosettaChain')`
- `src/rosetta/ChainMode.tsx`
- `src/rosetta/chain.css`
- `src/screens/RosettaScreen.tsx` (add one mode entry only)
- `e2e/rosetta-chain.spec.ts` (new)

## Goal

The Rosetta game: given one sentence in a random active language, name the language, then pick its English meaning, then find its equivalent in each remaining language.

## Acceptance criteria

- **Step 1, name the language:** 3 or 4 language choices from the active languages, always including a near-twin of the answer when one is active (Danish/Bokmål, Dutch/Afrikaans, Swedish/Danish).
- **Step 2, the meaning:** pick the English sentence from 3 choices drawn from the same text.
- **Step 3, the equivalents:** for each other active language (at most 3 per round, chosen at random), pick the matching sentence from 3 in that language.
- Wrong answers bounce back with no penalty; after two misses on a step, show a spelling-cue hint, as in the Loom.
- The round ends with the full row in every active language (tap to hear); one `gameRoundComplete` `{ game: 'rosettaChain', id: <text id>:<sentence id>, correct: <no misses> }` is emitted.
- Sentence choice favours sentences not yet seen, then those answered wrongly (pure, tested with a seeded random).
- Needs at least 2 active languages besides English; otherwise the mode shows the reason in text, via `lockedReason`.
- Tap and keyboard throughout; labelled choices; reduced motion; spoken forms when sound is on.
- e2e: with German, Dutch and Swedish on and a seeded random, play one chain to the end.

## Events, data, loading

- Emits `gameRoundComplete` with `game: 'rosettaChain'`, through the progress store (never `roundComplete`); the tapestry lists it as a game row.
- Texts come from `src/rosetta/texts.ts`; the content source does not affect them.
- Until the progress store and settings have loaded, show "Loading…" and accept no answers.

## Notes

- Use the shared `shuffle` and the seeded random in `src/lib/random.ts`; don't write another.
- Runs in parallel with RO2.
