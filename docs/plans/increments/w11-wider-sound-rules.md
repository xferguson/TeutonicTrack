# W11 Wider sound rules

Status: done (PR #74)

Depends on: W4, W10

Lane: data

Branch: ccr-f47e6623-z3yxlq

## Files owned

- `data/rules/catalogue.json` (new rules, in their logical places)
- `scripts/data/rules/match-rule.mjs`, `tag-rules.mjs` (+ tests), `wider-rules.test.ts`, new
- `scripts/data/rules/hand-check.json`, `scripts/data/rule-coverage.ts` (+ test)
- `src/loom/roundEnd.ts`, `src/loom/roundEndView.tsx` (+ tests), `e2e/roundEnd.spec.ts`
- Regenerated data: `data/threads/`, `data/journey/branches.json`, `data/words/rule-coverage.md`, `data/drift/drift.json`, `data/sample/threads.json`

## Goal

Playing the games, the learner sees many differences between words that no rule explains, so the Why chip is missing.
Find more sound changes and regular ending patterns, tag them onto the sheet, and let them reach the Loom, Shift Lab and the Journey.

## Acceptance criteria

- New rules cover consonant shifts, vowel shifts and regular endings that the sheet actually shows; each has at least four real examples and a short why note in our own words.
- Rules are only tagged on pairs that look related, so new rules don't tag unrelated words that happen to share letters.
- The Why chip shows only rules for the languages in the round.
- Every rule reaches Shift Lab; rules with enough threads become Journey sound nodes.
- The hand check covers the new rules, with false positives recorded.
