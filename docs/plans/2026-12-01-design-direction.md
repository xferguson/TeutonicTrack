# Design direction

Status: accepted

## Decisions

- Visual direction: **scholarly manuscript.**
  - Cream paper and iron-gall ink black, with a red accent for headings and emphasis.
  - An old-style serif; "why" notes set as marginal glosses.
  - The weaving metaphor is drawn as manuscript interlace (knotwork borders, threads in ink).
- Loom layout: **polygon on top, tile tray at the bottom.**
- Journey map: **a tapestry pattern**, drawn as an illuminated interlace grid.
  Finished nodes are inked in colour, unlocked ones outlined, locked ones faint.
- Round end: **a woven knot, the full set spoken in order, an optional "Why?" chip, and Next one tap away.**

## Palette and type

- Language colours are pigments a scribe would know: vermilion, lapis blue, verdigris green, ochre, oak-gall purple, sepia, slate, and rose madder.
  Each has a two-letter code and is checked against colour-blindness and dark mode.
  The dark theme is "candle-lit vellum": dark parchment with lighter inks.
- Typeface: an open-licence old-style serif with full coverage of þ ð æ ø å ä ö ü ß ĳ.
  Self-hosted so it works offline.

## Principles

- **The weaving metaphor runs through everything,** with a nod to Bodmer's title: words are threads, languages are colours, progress is cloth.
- Calm, adult, lightly witty, like Bodmer's tone.
  No cartoon mascots and no confetti storms.
- Phone portrait comes first; it must work one-handed.
- Language identity is shown by **colour + two-letter code** (EN DE NL AF SV NB DA IS), never by flags: languages aren't countries.
  The palette must stay distinguishable under the common colour-blindness types and in dark mode.

## Loom screen (portrait)

- The polygon sits in the top two-thirds.
  Each corner is a labelled slot (code + colour).
  English is pre-filled.
- Tiles show the full word; long words (*Wasserstoff*) shrink their text rather than truncate.
- The jumble sits in a tray along the bottom, within thumb reach.
- Two ways to place a tile: drag, or tap the tile and then tap the corner (accessibility and one-handed use).
- On a correct drop, a coloured thread is drawn from the centre to that corner.
  A finished round shows a small woven star, which becomes a row in the tapestry.

## Accessibility

- Every drag also works by tap; screen-reader labels on all tiles and corners; reduced-motion respected.
- Dark and light themes.
- Sound off by default until the user switches it on, with a mute control on every screen.
