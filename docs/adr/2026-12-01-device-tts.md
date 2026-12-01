# Device text-to-speech for audio

Status: accepted

## Context

Words must be spoken.
We have no native speakers and no budget for recordings, and the project is open source.

## Decision

Use the Web Speech API (`speechSynthesis`) with the device's built-in voices, behind the `Speaker` contract.
Language tags: en, de-DE, nl-NL, af-ZA, sv-SE, nb-NO (falling back to no/nn), da-DK, is-IS.

## Consequences

- Free, offline-capable on most devices, and no audio assets to host.
- Quality and coverage vary by device; Icelandic and Afrikaans are most likely to be missing.
  The app must say when a voice is missing and keep working silently (see `docs/research/2026-12-01-tts-voice-coverage.md`).
- Recorded audio (e.g. Lingua Libre) could be added later behind the same contract.
