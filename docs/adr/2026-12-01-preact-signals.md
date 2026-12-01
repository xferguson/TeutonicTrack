# Preact + signals for the UI

Status: accepted

## Context

The Loom needs components, interactive state and SVG rendering on phones, in a small offline bundle.
The repo uses TypeScript 7 (the native compiler).
Svelte and Vue type-checking tools depend on the old TypeScript JavaScript API.

## Decision

Use Preact with `@preact/signals`, written as plain TSX, which TypeScript compiles natively.
No UI or drag library: Pointer Events and SVG are used directly.

## Consequences

- The bundle stays small (about 5 kB for the framework).
- React-style patterns are widely known to contributors and agents.
- Animations are hand-rolled CSS/SVG; a shared helper is extracted once a pattern repeats.
