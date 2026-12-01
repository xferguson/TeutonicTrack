# DR3 Odd one out

Status: done (PR #36)

Depends on: DR2

Lane: UI

Branch: tt/dr3-odd-one-out

## Files owned

- `src/drift/oddOneOut.ts` (+ test)
- `src/drift/OddOneOutBoard.tsx`
- `src/drift/odd-one-out.css`
- `e2e/odd-one-out.spec.ts` (new)
- `src/screens/DriftScreen.tsx` (add one mode entry only)

## Goal

The Drift variant: four related forms, one of which has drifted in meaning or comes from another root (Swedish *och* beside and/und/en); pick it.

## Acceptance criteria

- Uses DR1's odd-one-out sets; order and shuffling are pure and tested with an injected random source.
- The reveal explains why the odd one is odd, in our own words, and names its root.
- Offered on the Drift screen as a second mode once at least 5 drift pairs have been answered correctly; before that it is listed with the reason in text.
- Progress kept in the `drift` store, using a separate key so it can't clash with DR2's data.
- Tap and keyboard; labelled choices; reduced motion; spoken forms when sound is on.
- e2e: solve one set.

## Notes

- Touches `DriftScreen.tsx` only to add the mode entry; DR2 builds the screen as a list of modes.
