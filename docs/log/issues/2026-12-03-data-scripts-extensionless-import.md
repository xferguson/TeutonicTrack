# Data scripts failed on an import without a file extension

Pattern: yes

## What happened

`npm run data:threads` failed with `ERR_MODULE_NOT_FOUND` for `src/lang/languages`, imported by `src/lang/genderColours.ts`.
The app's build and tests passed, because Vite and Vitest resolve imports without an extension.

## Root cause

The data scripts run under Node's own TypeScript support, which needs the `.ts` extension on relative imports.
`genderColours.ts` is shared by the app and the scripts, and was written in the app's style.

## Fix

The import now names `./languages.ts`.

## Pattern

Code reachable from `scripts/` must import with the `.ts` extension.
No test runs the generators under Node, so a check (lint rule or a test that imports the scripts with Node) would catch this before a data run does.
