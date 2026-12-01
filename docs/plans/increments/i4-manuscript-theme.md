# I4 Manuscript theme

Status: done (PR #15)

Depends on: none

Lane: UI

Branch: tt/i4-manuscript-theme

## Files owned

- `src/theme/**`
- `public/fonts/**`
- `src/style.css (may split it; see goal)`
- `index.html (font preload only)`

## Goal

Give the app the scholarly-manuscript look from `docs/plans/2026-12-01-design-direction.md`.
Split `src/style.css` into `src/theme/tokens.css` (colour, type, spacing tokens), `src/theme/base.css` and per-feature files, so later increments add styles in their own files instead of one shared stylesheet.

## Acceptance criteria

- One pigment colour per language (vermilion, lapis, verdigris, ochre, oak-gall, sepia, slate, rose madder) defined once, keyed by `LangCode` (DRY with `src/lang/languages.ts`).
- Pigments stay distinguishable under protanopia, deuteranopia and tritanopia: a unit test checks pairwise contrast with a simulation function.
- Light theme and a "candle-lit vellum" dark theme via `prefers-color-scheme`, tokens only.
- EB Garamond (OFL) self-hosted as woff2 in `public/fonts/`, precached, with a fallback stack; covers þ ð æ ø å ä ö ü ß ĳ.
- Corner slots and tiles show the language colour and code; no flags.
- e2e: screenshots at 360×780 in light and dark show no overflow; the font loads offline.

## Notes

- Runs in parallel with I5, I7, I8 and D2. Those add styles in their own new CSS files, so the split here must not move their files.
