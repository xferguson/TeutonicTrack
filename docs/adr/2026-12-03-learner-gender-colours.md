# Learners can choose their own gender colours

Status: accepted

## Context

Nouns are tinted by grammatical gender on the Loom and, now, in Drift.
The default inks in `src/lang/genderColours.ts` are tuned to stay apart from each other and from every language ink, for normal vision and the three dichromacies.
In use, the colours meant nothing until the learner had found a legend, and there was nowhere to see them all or to change one they disliked.

## Decision

Settings gains a "Gender colours" key: each gender's letter, name, colour and the languages that use it, with the tint switch beside them.
Each colour has a picker.
A chosen colour is stored as the `genderColours` setting (`{ m: '#rrggbb', ... }`), validated on load like every stored setting, and used in both themes.
A gender left unchosen keeps its tuned light and dark inks, and "Reset to the default colours" clears every choice.
Every tint reads its colour through `genderInks` and `genderStyle`, so the key, the Loom, the Fray and Drift always agree.

## Consequences

- A learner can pick colours that clash with a language ink or with each other; the tuned palette is only a default.
  Colour is never the only cue (the letter and the spoken name stay), so a poor choice costs clarity, not information.
- One chosen colour serves both themes; it may sit less well on one of them than the tuned pair did.
- The setting travels in backups with the other settings, with no migration.
