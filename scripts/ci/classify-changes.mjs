#!/usr/bin/env node
/**
 * Decide whether a change set can skip the full CI (typecheck/test/build).
 *
 * A change is "docs-only" when every touched file is documentation, or is a source
 * file whose changed lines are all comments or blank. Anything we can't prove is
 * harmless (config, workflows, renames, binaries, mixed lines) gets full CI.
 * The deploy workflow always runs the full test suite, so this is a speed-up, not
 * the last line of defence.
 *
 * CLI: git diff --unified=0 BASE...HEAD | node scripts/ci/classify-changes.mjs
 * Writes `docs-only=true|false` to $GITHUB_OUTPUT when set.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DOC_PATH = /(^docs\/|\.(md|mdx|txt)$|^LICENSE)/i;
const COMMENTABLE = /\.(ts|tsx|js|mjs|cjs|css|html)$/i;
const RISKY_META = /^(rename |copy |Binary files |GIT binary patch|old mode |new mode |similarity index )/;

/** @param {string} line trimmed source line */
function isCommentOrBlank(line) {
  if (line === '') return true;
  if (line.startsWith('//')) return true;
  if (line.startsWith('<!--')) return !line.includes('-->') || line.endsWith('-->');
  if (line.startsWith('/*')) return !line.includes('*/') || line.endsWith('*/');
  if (line.startsWith('*/')) return line === '*/';
  if (line.startsWith('*')) return !line.includes('*/') || line.endsWith('*/');
  return false;
}

/**
 * @param {string} diff output of `git diff --unified=0`
 * @returns {{ docsOnly: boolean, reasons: string[] }}
 */
export function classifyDiff(diff) {
  /** @type {string[]} */
  const reasons = [];
  const sections = diff.split(/^(?=diff --git )/m).filter((s) => s.startsWith('diff --git '));

  for (const section of sections) {
    const [header, ...lines] = section.split('\n');
    const match = /^diff --git a\/(.+) b\/(.+)$/.exec(header);
    if (!match) {
      reasons.push(`unparseable diff header: ${header}`);
      continue;
    }
    const [, from, to] = match;
    if (DOC_PATH.test(from) && DOC_PATH.test(to)) continue;

    if (from !== to || !COMMENTABLE.test(to)) {
      reasons.push(`${to}: not a documentation file`);
    } else if (lines.some((l) => RISKY_META.test(l))) {
      reasons.push(`${to}: rename, mode or binary change`);
    } else if (
      lines.some((l) => /^[+-]/.test(l) && !/^(\+\+\+|---) /.test(l) && !isCommentOrBlank(l.slice(1).trim()))
    ) {
      reasons.push(`${to}: non-comment change`);
    }
  }
  return { docsOnly: reasons.length === 0, reasons };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { docsOnly, reasons } = classifyDiff(readFileSync(0, 'utf8'));
  console.log(docsOnly ? 'Docs/comments-only change: minimal CI.' : 'Full CI required:');
  for (const r of reasons) console.log(`  - ${r}`);
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `docs-only=${docsOnly}\n`);
}
