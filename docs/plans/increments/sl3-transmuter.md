# SL3 Transmuter

Status: done (PR #38)

Depends on: SL2

Lane: UI

Branch: tt/sl3-transmuter

## Files owned

- `src/shiftlab/transmuter.ts` (+ test)
- `src/shiftlab/TransmuterBoard.tsx`
- `src/shiftlab/transmuter.css`
- `e2e/transmuter.spec.ts` (new)
- `src/screens/ShiftLabScreen.tsx` (add one mode entry only)

## Goal

**Rules as operators:** given an English word and its target form, the learner picks the rule tiles that turn one into the other (water → `t→ss` → Wasser; three → `th→d` → drei).

## Acceptance criteria

- Puzzles are built only from pairs that the D1 tagger (`scripts/data/rules/`) tags with at least one **learned** rule, so every puzzle is explainable by rules the learner already owns.
  Building is pure and tested over catalogue examples.
- The learner picks the rule tiles that apply (from learned rules plus 2 plausible distractors), then sees the transformation spelled out step by step with the changed letters highlighted.
  Order is not graded unless the tagger reports one; recognition comes first, per the vision.
- Several languages can branch from one English word when the catalogue has examples for more than one (e.g. three → drei / drie / tre).
- Shown in the Shift Lab home as a second mode once at least 2 rules are learned; before that it is listed and explained but disabled, with the reason given in text.
- Tap and keyboard; labelled tiles; reduced motion; spoken forms when sound is on.
- e2e: with two learned rules seeded, solve one Transmuter puzzle.

## Notes

- Reuse `src/loom/drag.ts` only if drag adds value; tap-to-select is enough for this mode.
