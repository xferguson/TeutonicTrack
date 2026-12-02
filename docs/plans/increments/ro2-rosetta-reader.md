# RO2 Rosetta reader

Status: planned

Depends on: G1, RO1

Lane: UI

Branch: tt/ro2-rosetta-reader

## Files owned

- `src/rosetta/reader.ts` (+ test): pure row and column building
- `src/rosetta/ReaderMode.tsx`
- `src/rosetta/reader.css`
- `src/screens/RosettaScreen.tsx` (add one mode entry only)
- `e2e/rosetta-reader.spec.ts` (new)

## Goal

Read one text in every active language side by side, one sentence per row; tap a sentence to hear it and see it lit up in every language.

## Acceptance criteria

- A text picker lists the RO1 texts, with title and how many of the active languages each covers.
- Columns are English plus the **active** languages in the settings order, using the shared language colours; languages a text lacks show "not in this text" once, not per row.
- On a phone (360 px), the reader switches to stacked rows: each sentence shows its forms one under another, labelled by language.
- Tapping (or Enter/Space on) a sentence highlights the same row in every language and speaks the tapped form when sound is on; a missing voice says so, as elsewhere.
- A `note` appears as a small "grammar" pop-in beside its row, closed by default, opened by tap or keyboard.
- Each text shows its credit (from `attribution`) at the foot of the reader.
- Reduced motion: no animated highlight.
- e2e: open the reader, pick a text, tap a German sentence, and the matching Dutch row is highlighted; offline; phone viewport.

## Events, data, loading

- Emits nothing; reading is not graded.
- Texts come from `src/rosetta/texts.ts` (static); the active languages come from the settings store, so turning a language on or off updates the columns live.
- Before settings have loaded (`settingsLoaded`), show "Loading…", not an empty reader.

## Notes

- Runs in parallel with RO3: each adds one mode entry to `RosettaScreen.tsx`; resolve that one-line conflict by merging `main`.
