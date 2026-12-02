# ready-when-green read CI on the previous head

Pattern: yes

## What happened

`scripts/dev/ready-when-green.sh` read CI on the previous head right after a push, before the new commit had registered.
Once it exited 1 on a transient error.
The orchestrator had chained `; echo merged` after it, so the failure still printed "merged".

## Root cause

The script did not check that the PR head was the commit just pushed.
The chained `;` ignored the exit status.

## Fix

Chain with `|| exit 1`, never `;`.
Consider having the script wait until the PR head equals the local HEAD before it reads CI.
