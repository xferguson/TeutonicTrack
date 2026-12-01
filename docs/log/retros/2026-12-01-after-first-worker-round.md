# Retro after the first worker round (I2, I3, D1)

Status: due

Due because 4 increments have merged since work started (I1, I2, D1, I3), per `AGENTS.md` § Decisions, issues, retros.
Any session can run it; claim it by opening a docs PR that sets this status to `in progress`.

## Inputs

- Issue log: `docs/log/issues/` (automerge on docs-only PRs, reused branch after squash, I1 review findings, settings async races, tracked test artefact).
- ADRs: `docs/adr/`.
- Review findings on PRs #3, #5, #6 and #7.

## Questions to answer

- Is there a pre-commit hook worth adding (e.g. refuse `test-results/`, `playwright-report/`)?
- Should the brief-to-worker prompt become a skill (`.claude/skills/`), since every increment repeats it?
- Should the review gate become a skill (the code-review run, then the brief checklist)?
- Did any review finding recur that a standard in `AGENTS.md` should prevent?

## Proposals

To be written by the session that runs the retro, then taken to the user.
