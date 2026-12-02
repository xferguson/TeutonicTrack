# RO4 Rosetta word alignment

Status: planned

Depends on: RO2

Lane: data, then UI

Branch: tt/ro4-rosetta-word-alignment

## Files owned

- `docs/research/2026-12-01-rosetta-alignment.md` (findings and status)
- `data/rosetta/*.json` (add optional word links only)
- `src/contracts/rosetta.ts` (add one optional field only)
- `src/rosetta/schema.ts` (validate the new field) (+ test)
- `src/rosetta/alignment.ts` (+ test)
- `src/rosetta/ReaderMode.tsx`, `src/rosetta/reader.css` (word highlighting only)
- `e2e/rosetta-reader.spec.ts` (one new test)

## Goal

In the reader, tap a word to see its counterparts lit up in the other languages.

## Acceptance criteria

- The research ticket is answered: offline statistical aligners (eflomal, fast_align) against hand alignment for texts this short, with a recommendation; status set to `done`.
- For at least one RO1 text, each sentence gets optional word links: groups of token positions per language that mean the same thing.
  Hand-made or tool-made, links are marked `reviewed: false` until a person checks them.
- The schema rejects links that point outside a sentence's tokens; tokenising is one pure, tested function used by both the schema and the reader.
- In the reader, tapping a word highlights its linked words in every column (and speaks it when sound is on); words with no link do nothing special.
- Sentences without links behave exactly as in RO2.
- e2e: tap "Menschen" in UDHR article 1 (German) and the linked Dutch word is highlighted.

## Events, data, loading

- Emits nothing.
- Data is the static RO1 files.
- No async loading beyond RO2's.

## Notes

- If the research says alignment is not worth it, ship only the research findings and set this brief to `done` with that verdict.
