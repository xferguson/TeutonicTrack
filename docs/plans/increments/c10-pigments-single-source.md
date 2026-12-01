# C10 Language colours defined once

Status: done (PR #43)

Depends on: none

Lane: cleanup (theme)

Branch: tt/c10-pigments-single-source

## Files owned

- `src/theme/pigments.ts`, `src/theme/tokens.css`, `src/theme/tokens.test.ts`
- A new small module or build step that writes the colour tokens (no new dependency)

## Goal

The pigment hex values live in both `pigments.ts` and `tokens.css`, guarded only by a test that they match.

## Acceptance criteria

- One source of truth (`pigments.ts`); the CSS custom properties are generated from it at build time or set once at startup, without a flash of unstyled colour.
- The colour-blindness tests still run against the same values.
- Light and dark themes unchanged (theme e2e screenshots pass).
