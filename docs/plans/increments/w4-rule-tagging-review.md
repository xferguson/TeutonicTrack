# W4 Sound-rule tagging on the sheet

Status: done (PR #68)

Depends on: W1

Lane: data

Branch: tt/w4-rule-tagging-review

## Files owned

- `scripts/data/rules/**` (tagger fixes, + tests)
- `data/rules/catalogue.json` (add or tighten rules; never remove one Shift Lab uses)
- `scripts/data/rule-coverage.ts` (+ test), new
- `data/words/rule-coverage.md` (generated report)
- `data/threads/*.json` (regenerated)

## Goal

Check how well the existing sound-rule tagger works on the sheet's 2,276 words, fix what it gets wrong, and report coverage, because Shift Lab and the Loom's "why" notes depend on these tags.

## Acceptance criteria

- `rule-coverage.ts` writes a report: per rule, how many threads it tags in each language, with five examples.
- A hand-checked sample of at least 50 tagged forms across rules is recorded in the report, with false positives listed.
- False positives that come from the sheet's old Dutch spellings (*vleesch*, *bosch*) or from drafted languages are fixed in the tagger or noted as known limits.
- Every fix starts with a failing tagger test that uses the real form.
- Threads are regenerated; Shift Lab tests still pass.
