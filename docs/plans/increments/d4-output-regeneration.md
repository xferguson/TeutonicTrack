# D4 Output, overrides and regeneration

Status: done (PR #25)

Depends on: D2, D3

Lane: data

Branch: tt/d4-output-regeneration

## Files owned

- `scripts/data/build.mjs (+ tests)`
- `data/overrides.json`
- `data/threads/**`
- `data/ATTRIBUTION.md`
- `.github/workflows/regenerate-data.yml`

## Goal

Produce the final, validated `data/threads/*.json` (split by Journey node) with sound-rule tags, apply hand overrides, and add a manual Action that regenerates the data and opens a PR.

## Acceptance criteria

- Every thread passes `src/content/validate.ts` validation.
- Each form is tagged with `tagRules` from D1.
- `data/overrides.json` (reviewable, applied last) can fix or remove a form or tag.
- CC BY-SA attribution file.
- `workflow_dispatch` Action runs the pipeline and opens a PR with the diff.
