# C11 Game results reach the tapestry and journey

Status: done (PR #53)

Depends on: C1, C4

Lane: logic (small feature)

Branch: tt/c11-game-events

## Files owned

- `src/app/events.ts` (add one event type) (+ test)
- `src/tapestry/store.ts`, `src/journey/store.ts` (subscriptions only)
- `src/drift/**`, `src/shiftlab/**` (emit calls only)

## Goal

Drift and Shift Lab deliberately emit nothing, because `roundComplete` would put non-thread ids into the tapestry and journey.
Give games their own typed event so their progress can be recorded properly.

## Acceptance criteria

- A typed `gameRoundComplete` event, `{ game: 'drift' | 'oddOneOut' | 'detective' | 'transmuter' | 'forecast', id, correct }`, separate from `roundComplete`.
- The tapestry records game rows distinctly (e.g. a different band or row style); the journey ignores them unless an id is a real thread.
- Tests prove `roundComplete` subscribers never see game ids.
