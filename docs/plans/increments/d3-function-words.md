# D3 Function-word inventory

Status: done (PR #23)

Depends on: D2

Lane: data

Branch: tt/d3-function-words

## Files owned

- `scripts/data/function-words/** (+ tests)`
- `data/threads/function-*.json (draft output)`

## Goal

Extract the complete closed class of function words (pronouns, articles, prepositions, conjunctions, auxiliaries and modals, negation, quantifiers, numerals, time/place/manner adverbs) with their equivalents in all 8 languages.

## Acceptance criteria

- Uses the D2 source cache and part-of-speech/category data; maps each to an English meaning.
- Output in the `Thread` contract with `tier: "function"`, grouped by subclass (for Journey nodes).
- Spot-check against the 10 function words in `data/sample/threads.json`.
