# Saved settings and async races (recurring)

Pattern: yes (seen in I1 and I2 reviews)

## What happened

Reviews found the same kind of bug twice:

- **I1:** a slow initial load could overwrite a sound toggle the user had just made.
- **I2:** with language toggles, a failed save restored a stale value and undid a later toggle.
  Also, the Loom remounted when settings finished loading, wiping a round the user had started.

## Root cause

Each setting was hand-wired with its own load, save and rollback logic.
Every copy had to get async ordering right by itself.

## Fix

I2 introduced one `Setting<T>` class in `src/settings/store.ts`:

- Saves are serialised.
- A failed save drops only its own change.
- A load never overwrites a change that was saved successfully.

A `settingsLoaded` signal gates screens that depend on settings.
I3 then used it for the Loom's saved position (`loomThread`).

## Lesson

New persisted state goes through `Setting<T>`; never hand-roll load and save.
Screens that read settings wait for `settingsLoaded`.
