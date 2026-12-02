# I10 Tapestry view

Status: done (PR #17); the screen was removed on 2026-12-02, see docs/adr/2026-12-02-remove-tapestry-tab.md

Depends on: I8

Lane: UI

Branch: tt/i10-tapestry

## Files owned

- `src/tapestry/** (+ tests)`
- `src/screens/TapestryScreen.tsx`
- `src/tapestry/tapestry.css`
- `src/main.tsx (replace the Tapestry placeholder route only)`

## Goal

Show progress as cloth: one woven row per mastered thread, coloured by language.

## Acceptance criteria

- Subscribes to `roundComplete` from `src/app/events.ts` and writes rows to the `tapestry` store; never edits `LoomScreen`.
- Rows drawn as SVG weave, accessible text summary, reduced-motion safe.
- Empty state explains how to weave the first row.
