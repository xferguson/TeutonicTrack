# I6 Round end

Status: done (PR #19)

Depends on: I5

Lane: UI

Branch: tt/i6-round-end

## Files owned

- `src/loom/roundEnd*.ts(x) (+ tests)`
- `src/loom/roundEnd.css`
- `src/screens/LoomScreen.tsx`

## Goal

When a round completes: draw the threads in, show a small woven knot, speak the full set in order (if sound is on), offer an optional "Why?" chip and a one-tap Next.

## Acceptance criteria

- Thread-draw animation from centre to each corner, skipped under reduced motion.
- The set is spoken in corner order using the `Speaker` contract; speaking can be skipped by pressing Next.
- The "Why?" chip appears only if the thread has `why` text or tagged `rules`; rule notes come from `data/rules/catalogue.json` (import the browser-safe `scripts/data/rules/schema.mjs` parse, or a small `src/content/rules.ts` loader; precached).
- e2e: finishing a round shows the knot and Next; the Why chip opens and closes.

## Notes

- Threads only carry `rules` once D4/I12 land; until then the chip is hidden for sample threads unless they gain `why` text.
