# SL1 Rule exposure and unlocking

Status: done (PR #32)

Depends on: G0

Lane: logic

Branch: tt/sl1-rule-exposure

## Files owned

- `src/shiftlab/exposure.ts` (+ test)
- `src/shiftlab/rulebook.ts` (+ test)
- `src/shiftlab/store.ts` (+ test)
- `src/contracts/shiftlab.ts` (new file)
- `src/app/start.ts` (one line to start exposure counting) and `src/app/start.test.ts`

## Goal

Every game quietly counts how often the learner has met each sound rule; once a rule has enough examples, its lab unlocks.
This is the "exposure comes first" step in the product vision.

## Acceptance criteria

- Subscribes to the existing `placement` event (no change to `LoomScreen.tsx`): a correct placement of a form tagged with rule ids in `thread.rules[lang]` counts one exposure per rule id.
  Thread lookup is injected, so the counter is pure and tested with fakes.
- Rule ids are checked against `data/rules/catalogue.json` (via `src/loom/roundEndRules.ts`); an unknown id is logged once and ignored, never counted.
- A rule is **unlocked** at a threshold (one named constant, default 3 exposures); **learned** once the learner finishes its Detective puzzle (SL2 writes that through `rulebook.ts`).
- State is persisted in the `ruleExposure` and `rulebook` stores from G0, validated on read; a slow load never overwrites newer counts (same pattern as `src/journey/store.ts`).
- `src/contracts/shiftlab.ts` exposes a small read interface for the lab screens: `exposure(ruleId)`, `isUnlocked(ruleId)`, `isLearned(ruleId)`, `markLearned(ruleId)`, plus a signal of unlocked rule ids.
- Tests cover zero, one and many rules per form, a wrong placement (no count), unknown ids, storage refused (counts kept in memory, visible error) and the threshold boundary.

## Notes

- The sample threads carry few rule tags; tests use fixture threads.
  With pipeline data (D1 tags every thread) exposure grows naturally.
