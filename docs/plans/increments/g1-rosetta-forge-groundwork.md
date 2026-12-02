# G1 Rosetta and Forge groundwork

Status: planned

Depends on: none

Lane: UI (shared groundwork)

Branch: tt/g1-rosetta-forge-groundwork

## Files owned

- `src/app/route.ts` (+ test)
- `src/app/events.ts` (`GAMES` list only) (+ test)
- `src/main.tsx` (two routes and the nav entries only)
- `src/screens/RosettaScreen.tsx` (new)
- `src/screens/ForgeScreen.tsx` (new)
- `src/storage/db.ts` (append migration v4 only)
- `src/storage/backup.ts` (`STORES` only)
- `src/storage/migration.test.ts`
- `src/drift/progressStore.ts` → `src/app/progressStore.ts` (move and generalise) (+ test), and the Drift imports of it
- `e2e/games-nav.spec.ts`
- `src/games-hub/**` (new, only if a games hub is needed; see below)

## Goal

Do the shared, conflict-prone wiring for Rosetta and Forge once, so that every later RO and FO increment touches only its own files.

## Acceptance criteria

- Two new routes, `#/rosetta` and `#/forge`; unknown hashes still go to the Loom.
- Each screen renders a **mode list** with no modes yet: a heading, one sentence on what the game is, and "No modes yet".
  The mode type follows `DriftScreen.tsx` (`id`, `label`, `Component`, optional `lockedReason`), so RO2, RO3, FO2, FO4 and FO5 each add one array entry and nothing else.
- Nav: Rosetta and Forge are reachable by keyboard, and existing link names are unchanged.
  At 360 px the nav must not scroll sideways or wrap (C9's test still passes).
  If eight entries don't fit, replace the four game links with one "Games" link to a hub at `#/games` that lists Shift Lab, Drift, Rosetta and Forge; every existing game route keeps working.
- `GAMES` in `src/app/events.ts` gains `rosettaChain`, `forgeAffix`, `forgeCompound` and `forgeBuild`; `parseGameRows` accepts them (test).
- IndexedDB migration v4 is appended (v1 to v3 untouched) and adds two stores: `rosetta` and `forge`.
  Values are `unknown`; each game validates its own data on read.
  Backup includes both; a test migrates v3 data to v4 and round-trips a backup.
- `createProgressStore` moves to `src/app/progressStore.ts` and takes the store name as well as the key and game, e.g. `createProgressStore('forge', 'affix', 'forgeAffix')`.
  Drift's behaviour and stored data are unchanged (Drift tests still pass unedited apart from imports).
- e2e: both new routes open from the nav (or the hub), offline, on a phone viewport.

## Events, data, loading

- Emits nothing itself; it only adds names that RO3, FO2, FO4 and FO5 emit.
- No content yet.
- The placeholder screens have no async data.

## Notes

- This is the only increment in this milestone that edits `main.tsx`, `route.ts`, `events.ts`, `db.ts` or `backup.ts`.
- Keep the placeholders minimal; the mode increments fill them.
