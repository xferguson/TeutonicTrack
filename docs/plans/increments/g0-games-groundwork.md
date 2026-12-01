# G0 Games groundwork

Status: done (PR #30)

Depends on: none

Lane: UI (shared groundwork)

Branch: tt/g0-games-groundwork

## Files owned

- `src/app/route.ts` (+ test)
- `src/main.tsx` (two routes and two nav links only)
- `src/screens/ShiftLabScreen.tsx` (new, placeholder)
- `src/screens/DriftScreen.tsx` (new, placeholder)
- `src/storage/db.ts` (append migration v3 only)
- `src/storage/backup.ts` (`STORES` only)
- `src/storage/migration.test.ts`
- `e2e/games-nav.spec.ts` (new)

## Goal

Do the shared, conflict-prone wiring for the Shift Lab and Drift games once, so their later increments each touch only their own files.

## Acceptance criteria

- Two new routes, `#/shift-lab` and `#/drift`, each showing a placeholder screen with a heading; unknown hashes still go to the Loom.
- Two nav links, labelled "Shift Lab" and "Drift", reachable by keyboard; existing nav link names unchanged.
- IndexedDB migration v3 is appended (v1 and v2 untouched) and adds three stores: `ruleExposure`, `rulebook` and `drift`.
  Values are `unknown`; each game validates its own data on read.
- Backup includes the three stores; a test migrates v2 data to v3 and round-trips a backup.
- e2e: both new routes open from the nav, offline, on a phone viewport.

## Notes

- The placeholder screens are replaced by SL2 and DR2; keep them to a heading and one sentence.
- This is the only increment in this milestone that edits `main.tsx`, `route.ts`, `db.ts` or `backup.ts`.
