# Technical architecture

Status: accepted

## App

- **UI: Preact + @preact/signals** (about 5 kB).
  It's chosen over Svelte and Vue because their editor and type-checking tools depend on the older TypeScript JavaScript API.
  We're on TypeScript 7, and plain TSX compiles natively there.
- Hash-based routing (works on GitHub Pages with no server): Journey, Loom, Tapestry, Settings.
- The Loom is drawn as an SVG polygon, with corner positions computed for N = 2–8.
  Drag uses Pointer Events directly (no library); tap-then-tap uses the same placement logic.
- Text-to-speech wrapper over the Web Speech API:
  - language tags: en, de-DE, nl-NL, af-ZA, sv-SE, nb-NO (falling back to no/nn), da-DK, is-IS;
  - it waits for the `voiceschanged` event before listing voices;
  - the first utterance is unlocked by a user gesture (iOS);
  - Settings shows which voices each device has.
- Fonts: EB Garamond (open font licence), self-hosted and precached.
  Its Latin coverage includes þ ð æ ø å ĳ.

## Content data pipeline (`scripts/data/`, Node, run on demand — not on every build)

- **Sources:**
  - kaikki.org Wiktionary extracts (CC BY-SA): English translations plus each target language's entries and etymologies.
  - FrequencyWords lists from OpenSubtitles (CC BY-SA), for ordering.
  - Later: Tatoeba and the UDHR texts.
- **Cognate detection:** group forms whose Wiktionary etymology traces back to the same Proto-Germanic (or Proto-West-Germanic) root word, using the `inh`/`der` templates.
  English counterparts are attached through translation tables.
- **Function words:** Wiktionary part-of-speech and category data (pronouns, determiners, prepositions, conjunctions, auxiliaries, numerals, adverbs), mapped to English meanings.
- **Sound-rule tagger:** a tested rules engine.
  Each correspondence is a pattern over English↔target forms with position constraints; each thread × language is tagged with the rules it shows.
- **Manual overrides file:** a hand-edited, reviewable file of corrections that are applied last.
- **Output:** versioned JSON committed to the repo (`data/threads/*.json`, split by Journey node), with an attribution file.
  The app build only reads these files, so builds are deterministic and offline-safe.
- A `workflow_dispatch` Action can regenerate the data and open a PR.

## Learning state (IndexedDB; migration v2, appended)

- `cards`: an FSRS schedule per thread × language (`ts-fsrs`, MIT licence).
  It updates after each drop: first-try correct, after a hint, or wrong.
- `journey`: node states (locked / unlocked / done) and the chosen path.
- `tapestry`: woven rows (thread, languages, date).
- Existing `settings` (active languages, sound, theme).
- Backup export and import already cover all stores, via `src/storage/backup.ts`.
- Round picker: due or weak threads within the current node, plus new ones.
  Difficulty (near-twins, Fray) comes from card strength.

## Testing (per AGENTS.md red-green TDD)

- Unit tests (Vitest) for: polygon geometry, round generation, sound-rule tagger, cognate grouping, scheduler integration, storage migrations, TTS voice selection (mocked).
- End-to-end tests (Playwright, preinstalled) for: placing tiles by drag and by tap-tap, offline play, settings persistence.
  These run in full CI.
