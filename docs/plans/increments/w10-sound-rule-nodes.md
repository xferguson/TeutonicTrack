# W10 Sound-rule Journey nodes

Status: done (PR #70)

Depends on: W2, W4

Lane: UI

Branch: tt/w10-sound-rule-nodes

## Files owned

- `src/journey/soundNodes.ts` (+ test), new
- `src/journey/branchGraph.ts` (attach the sound nodes)
- `src/journey/themeTitles.ts` (titles for sound nodes)

## Goal

Add the product vision's sound-rule nodes ("th → d words", "t → z words"): small nodes that gather threads showing the same sound rule, for early exposure before Shift Lab.

## Acceptance criteria

- One node per rule that tags at least 8 threads, holding its 8–15 most frequent threads, with `kind: "sound"`.
- A sound node unlocks after the learner has finished a core node that contains at least three of its threads.
- Threads in a sound node also stay in their theme node; the graph validator and `assertCoversThreads` still pass (adjust only if a thread may now be in two nodes, with a test).
- Titles name the rule in plain words.
