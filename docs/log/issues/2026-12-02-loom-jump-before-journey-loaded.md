# Loom jumped before the Journey choice loaded

Pattern: yes

## What happened

With the sheet's 271 thread files (W3, PR #66), the Loom rendered before the stored Journey choice had loaded.
It then remounted on the chosen node.
E2e helpers that held the first word timed out.

## Root cause

A screen read a store before that store had loaded, so it rendered once with defaults and again with the real value.

## Fix

`src/main.tsx` waits for `journeyLoaded` before rendering the Loom.
A spec records every clue shown after a reload, so a remount would fail it.
Screens must wait for every store they read, as they already do for `settingsLoaded`.
