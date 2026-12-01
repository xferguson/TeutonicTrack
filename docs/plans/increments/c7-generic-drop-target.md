# C7 A generic drop target (remove the Fray cast)

Status: done (PR #48)

Depends on: none

Lane: cleanup (types)

Branch: tt/c7-generic-drop-target

## Files owned

- `src/loom/drag.ts` (+ test)
- `src/loom/fray/FrayBoard.tsx`
- `src/screens/LoomScreen.tsx` (type argument only)

## Goal

`DropTarget` is typed to language codes, so the Fray casts gap indexes to `LangCode` to reuse drag.

## Acceptance criteria

- `DropTarget<K extends string>` and the drag functions are generic over the target key; the Loom uses `LangCode`, the Fray uses its gap key.
- No `as LangCode` cast is left in the Fray; typecheck proves it.
- Drag behaviour unchanged; drag and Fray e2e specs pass, repeated with `--repeat-each 8`.
