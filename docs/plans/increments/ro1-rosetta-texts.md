# RO1 Rosetta texts

Status: planned

Depends on: none

Lane: data

Branch: tt/ro1-rosetta-texts

## Files owned

- `data/rosetta/*.json` (new, one file per text)
- `data/rosetta/README.md` (new)
- `data/rosetta/ATTRIBUTION.md` (new)
- `src/contracts/rosetta.ts` (new file)
- `src/rosetta/schema.ts` (+ test)
- `src/rosetta/texts.ts` (+ test): the one place that imports and validates the bundled texts
- `docs/research/2026-12-01-parallel-texts.md` (findings and status)

## Goal

A small set of short texts, aligned sentence by sentence in all eight languages, with checked licences, bundled for offline use.

## Acceptance criteria

- The research ticket is answered: for each candidate (UDHR, *The North Wind and the Sun*, Andersen and Grimm, Tatoeba), record its licence, its coverage of all 8 languages (Afrikaans and Icelandic especially) and a verdict.
  Set the ticket's status to `done`.
- At least **two texts** ship, totalling about 30 to 60 sentences, each with English plus at least 5 of the 7 target languages, and ideally all 7.
  Suggested first text: UDHR articles 1 to 6, which have official translations in every language.
  Suggested second: a Tatoeba sentence group set of everyday sentences, if coverage allows; otherwise a public-domain tale excerpt.
- Contract (in `src/contracts/rosetta.ts`): a text has `id`, `title`, `source` (URL), `licence`, `attribution`, and ordered `sentences`.
  Each sentence has `id` and `forms: Partial<Record<LangCode, string>> & { en: string }`, plus an optional `note` (a grammar pop-in, in our own words, shown only where the text needs it).
- Sentences are aligned by meaning: where a translation merges or splits sentences, the row holds the merged text rather than a broken one.
- `src/rosetta/schema.ts` validates at the boundary (known language codes, unique ids, non-empty forms, English present) and fails loudly naming the text and sentence; tested with good and bad fixtures.
- Texts are imported statically through `src/rosetta/texts.ts`, so they are precached and work offline.
- `data/rosetta/ATTRIBUTION.md` credits each source as its licence requires; the in-app credit is RO2's job and reads from the `attribution` field.

## Events, data, loading

- Emits nothing.
- Data comes only from `data/rosetta/`; it does not depend on the content source (`ContentSource`), so pipeline data doesn't change it.
- Static imports: there is no async loading.

## Notes

- Downloading needs network access to the source hosts (for example `unicode.org` for UDHR translations and `downloads.tatoeba.org`).
  If the sandbox refuses a host, ask the user to allow that exact host rather than typing texts in from memory.
  Never present remembered text as sourced.
- Keep the bundle small (well under 100 KB of JSON in total).
- No Bible texts.
