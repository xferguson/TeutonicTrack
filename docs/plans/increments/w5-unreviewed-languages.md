# W5 Show drafted languages as unreviewed

Status: done (PR #61)

Depends on: none

Lane: UI

Branch: tt/w5-unreviewed-languages

## Files owned

- `src/content/provenance.ts` (+ test), new
- `src/screens/SettingsScreen.tsx` (one new section)
- `src/lang/**` only if a label helper is needed there

## Goal

Tell the learner plainly that the Afrikaans, Norwegian and Icelandic words were drafted without a native speaker's check (`docs/adr/2026-12-02-drafted-translations.md`).

## Acceptance criteria

- `provenance.ts` is the one source of truth for which languages are drafted and which come from the user's sheet.
- Settings shows, next to each drafted language, a short label such as "drafted, not yet checked by a native speaker".
- The language toggles show the same marker; it has an accessible name, not just an icon.
- When a reviewer has checked a language, flipping one value in `provenance.ts` removes the label (test).
- Works with screen readers and in both themes; no layout break at 360 px.
