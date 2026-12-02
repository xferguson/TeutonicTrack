# FO1 Forge affix data

Status: planned

Depends on: none

Lane: data

Branch: tt/fo1-forge-affix-data

## Files owned

- `data/forge/affixes.json` (new)
- `data/forge/README.md` (new; FO3 adds its own section)
- `src/contracts/forgeAffix.ts` (new file)
- `src/forge/affixSchema.ts` (+ test)
- `src/forge/affixes.ts` (+ test): the one place that imports and validates the file

## Goal

A hand-compiled, reviewable catalogue of the productive affixes the Germanic languages share, with example words, for the Forge affix game.

## Acceptance criteria

- About 15 affix families, covering at least the ones the vision names: be-, ge-, ver-/for-, er-, ent-/ont-, mis-, un-; -ness/-heit, -ship/-schaft, -dom/-tum, -hood, -less/-los, -ful/-voll, -ly/-lich/-lijk/-lig, -y/-ig, -ish/-isch/-isk, -ing/-ung, -er, -some/-sam/-som, -en.
- Each family has: `id`, `kind` (`prefix` or `suffix`), a short meaning in our own words, and its form in each language that has it (`affix` per `LangCode`, with variants such as `-heit/-keit`).
  Languages that use a different, unrelated affix are listed as `divergent` with that affix, not left out; they are good teaching material.
- Each family has 3 to 6 **examples**: one meaning across languages, each with `base` and `derived` forms stored explicitly (dark → darkness, dunkel → Dunkelheit, donker → donkerheid), because spelling changes (happy → happiness) must not be guessed.
- Every family has a `source` (the Wiktionary entry checked) and `reviewed: false`.
- `src/forge/affixSchema.ts` validates at the boundary: known language codes, unique ids, a derived form that contains the affix (allowing listed variants), and at least 3 languages per example.
  It fails loudly, naming the family and example; tested with good and bad fixtures.
- Imported statically, so it is precached and works offline.

## Events, data, loading

- Emits nothing.
- Data comes only from `data/forge/affixes.json`, not the content source.
- Static import: no async loading.

## Notes

- Curated by hand, like Drift; don't present it as generated.
- Explanations in our own words, never quoted from Bodmer.
- Runs in parallel with FO3; the two share no files except `data/forge/README.md`, where each owns its own section.
