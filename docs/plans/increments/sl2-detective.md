# SL2 Shift Lab screen and Detective

Status: done (PR #35)

Depends on: SL1

Lane: UI

Branch: tt/sl2-detective

## Files owned

- `src/screens/ShiftLabScreen.tsx` (replace the G0 placeholder)
- `src/shiftlab/detective.ts` (+ test)
- `src/shiftlab/shiftlab.css`
- `e2e/shift-lab.spec.ts` (new)

## Goal

The Shift Lab home and its first mode, **Detective**: the learner works out a sound rule from examples before it is named.

## Acceptance criteria

- The lab home is built as a list of modes (Detective now; SL3 and SL4 each add one entry), so later modes don't edit each other's lines.
- Lab home lists rules from the catalogue in three states: locked (faint, shows "met N of 3"), unlocked (Detective available) and learned (in the Rulebook, with its explanation card).
  Rule titles and language colours come from the catalogue and `src/theme`; no new colour definitions.
- **Detective puzzle** (pure builder in `detective.ts`, tested with an injected random source):
  - show 3–4 example pairs from the rule's `examples` for one of its languages (e.g. ten/zehn, two/zwei, tongue/Zunge);
  - ask for the target form of a held-back example from 4 choices; distractors come from the rule's `counterExamples` and from forms of the same language in other examples, never a duplicate of the answer;
  - correct: the rule's `why` card is shown and `markLearned` is called; wrong: say so, keep the same puzzle, no lives or timer.
- Tap to answer; every choice is a labelled button; the device voice reads a pair when tapped if sound is on (reuse the `Speaker` contract); reduced motion respected.
- Rules with fewer than 4 examples in a language are skipped for that language (tested), so no puzzle is malformed.
- e2e: seed exposure for one rule (test hook or IndexedDB seeding, as `e2e/fray.spec.ts` does), solve its Detective puzzle, and see it move to the Rulebook.
