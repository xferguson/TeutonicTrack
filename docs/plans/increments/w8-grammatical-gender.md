# W8 Grammatical gender in the games

Status: done (PR #67)

Depends on: W1

Lane: UI (touches `src/contracts/`)

Branch: tt/w8-grammatical-gender

## Files owned

- `src/contracts/content.ts` (one optional field)
- `src/content/validate.ts` (+ test)
- `scripts/data/sheet-threads.ts` (emit the field)
- `src/lang/genderColours.ts` (+ test), new
- the tile components in the Loom and Fray, and `src/screens/SettingsScreen.tsx` (one toggle)

## Goal

Use the noun genders D5 already records (German der/die/das, Dutch de/het, Scandinavian common/neuter, Icelandic m/f/n) so learners see them while they play.

## Decision

The user chose on 2026-12-02 to colour tiles by gender (option B).
Articles are not added to the words, and nothing else about play changes.

## Acceptance criteria

- `Thread` gains an optional `gender` map per language; the validator accepts only known values per language.
- Threads without it still validate (the sample has none).
- Each noun tile is tinted by its gender in that language: masculine, feminine, neuter, common (Dutch and Scandinavian *de*/*en* words), and plural.
  English and Afrikaans tiles stay untinted.
- The gender colours live in one module next to the language colours, and are clearly different from them, so a tile's language and gender can't be confused.
- Colour is never the only cue: each tinted tile also carries a small text mark (m, f, n, c, pl) and an accessible name ("feminine").
- The palette passes contrast checks in both themes and stays distinguishable under the common colour-vision deficiencies.
- A short legend explains the colours where gender first appears, and Settings can turn the tint off.
- Tests cover the mapping from gender to colour and mark, the untinted languages, and the off switch.
