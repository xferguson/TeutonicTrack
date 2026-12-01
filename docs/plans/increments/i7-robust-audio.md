# I7 Robust audio

Status: done (PR #14)

Depends on: none

Lane: UI

Branch: tt/i7-robust-audio

## Files owned

- `src/audio/** (+ tests)`
- `src/screens/SettingsScreen.tsx (voice section only)`
- `e2e/audio.spec.ts`

## Goal

Make speech reliable across devices and show the learner which languages have a voice.

## Acceptance criteria

- Voice choice per language with fallbacks (nb → no → nn; prefer local voices); listens for `voiceschanged`.
- iOS: the first utterance is unlocked by a user gesture.
- Settings lists each active language with "voice available" or "no voice on this device"; missing voices degrade silently with that notice.
- All of it unit-tested against a fake `speechSynthesis` that models late-loading voices.
- Log device findings in `docs/research/2026-12-01-tts-voice-coverage.md`.

## Notes

- Independent of every other open increment except where Settings layout overlaps with I4 CSS (styles go in `src/audio/audio.css`).
