# Execution log

The work is split into small increments, and each one ships playable value.
How increments are run and reviewed is described in `AGENTS.md` (Process) and `docs/adr/2026-12-01-tracer-bullet-increments.md`.
Each increment has its own heading and `Status:` line (planned / in progress / in review / done / blocked).
Update only the increment you are working on.

## M0 — Foundations

### I0 Planning record

Status: in progress

Planning docs, ADRs, research tickets, engineering standards and process in `AGENTS.md`.

## M1 — Tracer bullet

### I1 Tracer bullet

Status: planned

Covers:

- Preact + signals; `src/contracts/`.
- A hash router with placeholder screens for Loom, Settings, Journey and Tapestry.
- One triangle round (house / Haus / huis), played by tap-tap and judged by `src/loom/round.ts`.
- A minimal speaker and a stored sound setting.
- An end-to-end test in CI.

Exit: playable on a phone at the live URL.

## M2 — A real Loom (UI lane)

### I2 Polygon N = 2–8 and language toggles

Status: planned

### I3 Sample content (about 20 threads, all 8 languages)

Status: planned

### I4 Manuscript theme

Status: planned

### I5 Drag and hints

Status: planned

### I6 Round end (knot, spoken set, Why?)

Status: planned

### I7 Robust audio and voice availability

Status: planned

## Data lane

### D0 Word-sheet import and Journey order

Status: in review

Imports the user's four word sheets (2,276 words), drafts the missing Afrikaans, Norwegian and Icelandic, and orders the words into Journey branches and nodes by weighted frequency.
See `data/README.md` and `docs/adr/2026-12-02-frequency-weighted-journey-order.md`.

### D1 Sound-rule engine

Status: planned

### D2 Source fetch and cognate grouping

Status: planned

### D3 Function-word extraction

Status: planned

### D4 Output, overrides and regeneration Action

Status: planned

## M3 — Learning loop (UI lane)

### I8 Cards (FSRS) and storage migration v2

Status: planned

### I9 Journey map

Status: planned

### I10 Tapestry view

Status: planned

### I11 Fray build tier

Status: planned

### I12 Switch to pipeline data

Status: planned

## Retro checkpoints

Held after every 4 merged increments and at each milestone.
Each retro gets its own file, `docs/log/retros/YYYY-MM-DD-slug.md`.
