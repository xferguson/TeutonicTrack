# E2E test reloaded before the save landed

Pattern: yes

## What happened

A Settings e2e test (W8, PR #67) reloaded the page straight after toggling a setting.
The IndexedDB write had not landed yet, so the reload showed the old value.
The test passed on a quiet machine and failed under load.

## Root cause

The UI updates before the asynchronous save finishes, and the test treated the toggle as done.
Reloading is a race against the write.

## Fix

Wait for the stored value with `expect.poll(() => storedSetting(...))` before reloading.
The helper lives in `e2e/support/idb.ts`.
Any e2e test that reloads after a change should poll the store first.
