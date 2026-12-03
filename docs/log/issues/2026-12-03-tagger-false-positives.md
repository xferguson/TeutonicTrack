# Sound rules tagged on unrelated words

Pattern: yes

## What happened

Adding short, general rules (c ↔ k, lost endings, short i ↔ ü) tagged many pairs that are not cognates, such as *chalk* ↔ *Kreide* and *outside* ↔ *draussen*.
A learner tapping Why would have been told about a sound change that never happened.

## Root cause

The tagger only checked that the two letter patterns sat after the same number of vowel groups.
It never asked whether the two words were related at all.

## Fix

A cognate check on consonant skeletons now runs before any rule is tried (see `docs/adr/2026-12-03-cognate-check.md`).
The new rules also carry guards learnt from the false positives, recorded as tests in `scripts/data/rules/wider-rules.test.ts`.

## Pattern

Every rule added to the catalogue is a new chance for false positives.
New rules should come with negative look-alikes in tests, and with hand-check entries, before they are tagged across the sheet.
