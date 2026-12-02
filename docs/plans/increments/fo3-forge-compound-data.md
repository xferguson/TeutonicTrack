# FO3 Forge compound data

Status: planned

Depends on: none

Lane: data

Branch: tt/fo3-forge-compound-data

## Files owned

- `data/forge/compounds.json` (new)
- `data/forge/README.md` (its own "Compounds" section only)
- `src/contracts/forgeCompound.ts` (new file)
- `src/forge/compoundSchema.ts` (+ test)
- `src/forge/compounds.ts` (+ test): the one place that imports and validates the file

## Goal

A hand-compiled, reviewable set of native Germanic compounds whose meaning can be worked out from their parts, especially where English borrowed a Latin or Greek word instead.

## Acceptance criteria

- About 30 compounds, across at least 5 of the 7 target languages.
  Examples: Handschuh, Wasserstoff, Sauerstoff, Fernsehen, Kühlschrank, Fahrrad, Krankenhaus, ziekenhuis, sjukhus, Stinktier, ordbok, rúnstykki.
- Each compound has: `id`, `lang`, `whole` form, ordered `parts` (`form` plus English gloss, with any linking element such as *-s-* or *-en-* marked as a link, not a part), the English meaning, 3 meaning choices (the answer exactly once), the English word used instead (e.g. *hydrogen*, from Greek) where there is one, and a one-sentence note in our own words.
- Optional `cognates`: the same compound in other languages where it exists (Handschuh, handschoen, handske), used by FO5.
- Every entry has a `source` (the Wiktionary entry checked) and `reviewed: false`.
- `src/forge/compoundSchema.ts` validates at the boundary: known language codes, unique ids, parts and links joining to the whole (ignoring case), and the answer among the choices exactly once.
  It fails loudly, naming the entry; tested with good and bad fixtures.
- Imported statically, so it is precached and works offline.

## Events, data, loading

- Emits nothing.
- Data comes only from `data/forge/compounds.json`, not the content source.
- Static import: no async loading.

## Notes

- Curated by hand; don't present it as generated.
- Runs in parallel with FO1.
