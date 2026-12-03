# Choose the related word for a set, unless nobody uses it

Status: accepted

## Context

The sets on the Loom show one meaning in eight languages, so a learner sees how the languages are related.
The user's sheet often gives a correct word that hides that relation when a common related word exists.
For example, *a little* was shown with Swedish *en smula* and German *ein wenig*, while Dutch and Afrikaans had *een beetje* and *'n bietjie*.
Everyday Swedish says *lite* (cognate with *little*), and everyday German says *ein bisschen* (cognate with *beetje* and *a bit*).
The sheet also has pre-reform spellings (Dutch *visch*, German *schliessen*), dated or literary words (*Walfisch*, *terstond*), wrong genders and a few wrong meanings.
The other half of the app's value is learning the words people really use, so swapping in an obscure cognate would teach the wrong thing.
No native speaker is available to check the changes.

## Decision

- A second overlay, `data/source/alignment.csv`, in the same format as `corrections.csv`, is applied after it when the words load.
  A later overlay may change a cell that an earlier one already fixed.
- For each cell, prefer the word that is related to the others when it is common, in the same sense and in a neutral register.
- Keep the unrelated word when the related one is archaic, formal, regional, a false friend or much rarer.
  For example, Danish keeps *lave mad* for *to cook*, because *koge* means *to boil*.
- Where two clusters form, show them both rather than force one.
  *A little* now shows *little*, *lite*, *lidt*, *litt* and *dálítið* next to *een beetje*, *'n bietjie* and *ein bisschen*.
- Rarity was checked against `wordfreq`; a related word much rarer than the sheet's word was not used.
- Spelling follows the current standards: German after 1996, Dutch after 1947 and Swedish after 1906.
- English cells change only for slips, because thread ids are made from the English.
- No new rows are added when the related word would only repeat an existing set.
- Every row's note gives its reason, so a later reviewer can check or undo it.

## Consequences

- About 850 cells change (see `git log data/source/alignment.csv`); the user's sheet stays as exported.
- Sound-rule tags follow the new words: the tagger reruns on the generated data, and the hand check in `scripts/data/rules/hand-check.json` follows forms that changed.
- The choices are a linguist's judgement without a native speaker's check; a review sheet answer can override any of them in `alignment.csv`.
- Danish nouns still had capital letters, as in the sheet; `docs/adr/2026-12-03-modern-danish-case.md` lowercases them.
