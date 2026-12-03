# Journey order: Bodmer's tiers, then weighted frequency

Status: accepted

## Context

The user's word sheets hold 2,276 words: nouns, adverbs, adjectives and verbs.
The product vision sets Bodmer's order: little words (function words) first, then core words, then drifted words.
It says frequency lists set the order within that, and that Journey nodes hold about 8–15 threads.
The user asked us to prioritise, categorise and batch the words that way, and to fall back on a weighted word frequency when in doubt.

## Decision

- **Tiers:** adverbs are the little words and come first.
  Nouns, verbs and adjectives are core words.
  Drifted words are a later catalogue and are not part of this step.
- **Categories:** nouns and adverbs keep the sheet's thematic category, which follows Bodmer's groups.
  Adjectives and verbs have none and form one branch each.
- **Branches:** one per tier and category.
  Within a tier, branches are ranked by the mean weighted frequency of their ten commonest words.
- **Nodes:** inside a branch, words are ranked by weighted frequency and cut into evenly sized nodes of 8–15 words.
  A branch with fewer than 8 words is a single node.
- **Weighted frequency:** the mean of the Zipf frequency of the word's form in each language, weighted English 3, German 2, Dutch 2, Swedish 1, Danish 1, Norwegian 1, Icelandic 0.5.
  A language with no reading for a word is skipped, not counted as zero.
  Afrikaans has no frequency data and no weight.
- **Ties** break on the word id, so the output is reproducible.
- **Source:** `wordfreq` (CC BY-SA 4.0 data), run on demand by `scripts/data/frequency.py`.
  The weights live in `scripts/data/prioritize.ts` and are easy to tune.

## Consequences

- `data/words/branches.json` is a reviewable, deterministic ordering that the Journey can read.
- The big unthemed groups (the "general" nouns, the verbs and the adjectives) become many nodes in frequency order.
- Multi-word entries (phrases, the clock times) score low because `wordfreq` scores a phrase by its rarest part.
- Old Dutch spellings in the sheet (*vleesch*, *bosch*) read as rare, so those words rank lower than they should until the sheet is corrected.
- Weights are a judgement.
  If the order feels wrong in play, change the weights and regenerate.
