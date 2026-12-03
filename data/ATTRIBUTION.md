# Attribution for generated word data

The files in `data/threads/` are derived from open sources and are shared under the same terms.

## Wiktionary (via kaikki.org)

Word forms, translations, glosses, etymology links and part-of-speech and category data come from the English Wiktionary, as extracted by kaikki.org (Tatu Ylonen's wiktextract).

- Source: https://en.wiktionary.org/ and https://kaikki.org/
- Licence: Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/
- Credit: the Wiktionary contributors.

## FrequencyWords (OpenSubtitles)

The order in which words are introduced uses word-frequency lists from the FrequencyWords project, built from OpenSubtitles.

- Source: https://github.com/hermitdave/FrequencyWords
- Licence: Creative Commons Attribution-ShareAlike 4.0 (CC BY-SA 4.0).
- Only the rank of each word is used; the lists themselves are not redistributed.

## Our own work

The sound-rule catalogue (`data/rules/catalogue.json`), the tags it produces and the hand corrections in `data/overrides.json` are original to this project.
Anything derived from Wiktionary stays under CC BY-SA 4.0, so the whole of `data/threads/` is offered under CC BY-SA 4.0.

## Changes made

Entries were filtered, grouped into threads, reduced to one form per language, tagged with sound rules and then hand-corrected.
The forms have not had native-speaker review.
The sample data in `data/sample/` has its own note, `data/sample/ATTRIBUTION.md`.
