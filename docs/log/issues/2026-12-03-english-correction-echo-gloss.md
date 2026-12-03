# An English correction with a sense note broke the drafted echo

Pattern: no

## What happened

Correcting the English cell *to stock (glue)* to *to stick (glue)* stopped the words from loading: the drafted row's echo was *to stick (glue)* but the sheet row read *to stick*.

## Root cause

The drafted files echo the English without its bracketed sense note, but `applyCorrections` copied the whole new value into the echo.

## Fix

The echo is now the parsed English text, and a test covers a correction with a sense note.
