# Round two worker findings (I4, I5, I7, I8)

Pattern: yes (workers reporting green before running the whole suite; e2e timing)

## What happened

- **I7 broke seven existing e2e tests.**
  The worker put a "voice available" note inside each language `<label>`.
  That changed the checkbox's accessible name, so the existing specs that find it by name timed out.
  The worker had run only its own spec and misread a failure list as "6 passed".
- **I5's hint e2e failed in CI but passed locally.**
  The drag helper could start a second drag while the first tile was still gliding back.
  Only one miss was counted, so no hint appeared.
  It failed 4 of 60 runs under load.
- **Workers wasted calls on the sandbox.**
  Long compound Bash commands and heredocs were refused, once silently with no files written.
  Fresh worktrees have no `node_modules`.
  The full e2e suite takes about 2 minutes, longer than the foreground tool timeout.

## Root cause

- Workers ran a narrow test set and reported success.
- Raw mouse input does not auto-wait for layout the way `click()` does.
- The brief-worker prompt did not mention the sandbox limits.

## Fix

- I7: the note is now a sibling element linked by `aria-describedby`, with a regression test on the exact accessible name.
- I5: `settled()` waits until positions are unchanged for three samples; 160 of 160 passes under load.
- `.claude/skills/brief-worker/SKILL.md` now says: run `npm ci --offline`, run e2e in the background, run the full unit and e2e suites before reporting, avoid heredocs.

## Lessons

- Report "green" only for the full suite, never for the worker's own spec.
- Changing text inside an existing control changes its accessible name.
  Add information as a sibling and link it with `aria-describedby`.
- Drag tests must wait for layout to settle before measuring.
- A passing local run is weak evidence for timing-dependent e2e; repeat it under load (`--repeat-each`, many workers).

## Smaller notes

- I4 keeps the pigment hex values in both `pigments.ts` and `tokens.css`, guarded by a test, because the single source would need a change to `main.tsx`.
  Revisit when `main.tsx` can take a one-line wiring change.
- I8 starts card scheduling from `LoomScreen`, not `main.tsx`, for the same reason.
