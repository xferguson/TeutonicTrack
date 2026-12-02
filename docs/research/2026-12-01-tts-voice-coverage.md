# Research: device voice coverage

Status: open

Record which built-in voices exist for each language on common platforms: iOS Safari, Android Chrome, desktop Chrome/Edge/Safari/Firefox.
Icelandic and Afrikaans are the main risks.
Add a dated note below each time a device is tested.
<<<<<<< HEAD
=======

## 2026-12-01: what the app now does about coverage

Status: no physical device tested yet; behaviour below is from the spec and the fake `speechSynthesis` in tests.

- Chrome and Android report an empty voice list until `voiceschanged` fires, so the app re-reads voices on that event.
- iOS Safari only speaks after a user gesture, so the first tap or key press plays a silent utterance to unlock it.
- Voice choice prefers local voices, then an exact region match; Norwegian tries `nb`, then `no`, then `nn`.
- Settings shows "voice available" or "no voice on this device" for each language.
- Still to do: record real findings per device here (Icelandic and Afrikaans first).
>>>>>>> origin/main
