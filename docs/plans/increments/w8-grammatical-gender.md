# W8 Grammatical gender in the games

Status: blocked: needs the user's choice of how gender is shown (see Open question)

Depends on: W1

Lane: UI (touches `src/contracts/`)

Branch: tt/w8-grammatical-gender

## Files owned

- `src/contracts/content.ts` (one optional field)
- `src/content/validate.ts` (+ test)
- `scripts/data/sheet-threads.ts` (emit the field)
- the game files the chosen display needs, named in the PR

## Goal

Use the noun genders D5 already records (German der/die/das, Dutch de/het, Scandinavian common/neuter, Icelandic m/f/n) so learners see them while they play.

## Open question for the user

How should gender show?

- Option A: show the article with the word (*der Hund*, *het huis*, *ett hus*).
- Option B: colour or mark the tile by gender.
- Option C: leave words bare in play, and show gender only in the round-end summary.

## Acceptance criteria

- `Thread` gains an optional `gender` map per language; the validator accepts only known values per language.
- Threads without it still validate (the sample has none).
- The chosen display, tested, accessible and in both themes.
