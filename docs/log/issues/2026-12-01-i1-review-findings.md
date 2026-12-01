# I1 review findings

Pattern: watch (async state and browser APIs)

## What happened

The I1 review gate (code-review, medium effort) found five important issues:

- **Next did nothing with one thread:** the index didn't change, so the effect never re-ran.
- **A late settings load could overwrite a toggle the user had just made.**
- **Persistent storage was only requested when the user opened Settings.**
- **A failed settings save left the UI showing a value that wasn't stored.**
- **Speech was silent before `voiceschanged`, and Norwegian voices reported as `no` weren't found.**

## Root causes

- Round state was derived in an effect instead of created at the event that changes it.
- Async startup loads weren't ordered against user actions.
- A startup responsibility was moved into a screen while refactoring.
- Browser API timing (voices load late) wasn't modelled in the fake used by tests.

## Fixes

All five were fixed test-first (the router and store tests were new), along with the review's nits.
Exception: `ts-fsrs` stays installed now on purpose, to freeze the lockfile per the plan.

## Lessons

- Create state where the event happens; remount with `key` when inputs change.
- Every async load that writes to shared state must not clobber a user's later change.
- Test fakes should model the real API's timing quirks (e.g. empty `getVoices()`).
- The UI went before its end-to-end test in I1.
  From now on, write the end-to-end spec first for UI behaviour.
