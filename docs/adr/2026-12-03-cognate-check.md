# Tag sound rules only on words that look related

Status: accepted

## Context

The wider rule catalogue matches short letter patterns such as c ↔ k or a lost final -e.
Matched on every pair in the sheet, those patterns also tag words that are not related at all (*write* ↔ *skriva*, *smoke* ↔ *Rauch*), and the Why chip then explains a sound change that never happened.

## Decision

- Before tagging, the tagger checks that the English word and its translation look related.
- Each word is reduced to a consonant skeleton by sound class (lips, tongue tip, back of the mouth, l, r, nasals).
- The pair passes if the skeletons share at least half their length in order (longest common subsequence), and, where both words start with a firm consonant, the first consonants are of the same class.
- A bracketed sense note in the English cell (*dear (expensive)*) is not part of the word.
- The Why chip shows only the rules tagged for the languages in the round.

## Consequences

- Most false positives from the new rules disappear; the checked threshold keeps real cognates such as *tooth* ↔ *Zahn* and *year* ↔ *år*.
- Words with no consonants, or that start with a vowel, h, w, j or y, are judged on the skeleton alone, so a few false positives remain.
- Related words that changed a lot (or gained a prefix) can be missed; the hand check records these as `missed`.
