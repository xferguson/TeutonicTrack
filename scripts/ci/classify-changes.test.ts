import { describe, expect, it } from 'vitest';
import { classifyDiff } from './classify-changes.mjs';

/** Build a minimal `git diff --unified=0` section for one file. */
const fileDiff = (path: string, lines: string[], from = path) =>
  [`diff --git a/${from} b/${path}`, `--- a/${from}`, `+++ b/${path}`, '@@ -1,1 +1,1 @@', ...lines].join('\n');

describe('classifyDiff', () => {
  it('treats an empty diff as docs-only', () => {
    expect(classifyDiff('')).toEqual({ docsOnly: true, reasons: [] });
  });

  it('treats markdown and docs/ changes as docs-only', () => {
    const diff = [
      fileDiff('README.md', ['-old', '+new']),
      fileDiff('docs/adr/2026-12-01-storage.md', ['+# Storage']),
      fileDiff('docs/diagram.png', []),
    ].join('\n');
    expect(classifyDiff(diff).docsOnly).toBe(true);
  });

  it('treats comment-only code changes as docs-only', () => {
    const diff = [
      fileDiff('src/a.ts', ['-// old comment', '+// new comment', '+/**', '+ * JSDoc', '+ */', '+']),
      fileDiff('src/style.css', ['+/* a note */']),
      fileDiff('index.html', ['+    <!-- a note -->']),
    ].join('\n');
    expect(classifyDiff(diff).docsOnly).toBe(true);
  });

  it('requires full CI when real code changes', () => {
    const result = classifyDiff(fileDiff('src/a.ts', ['+// comment', '+const x = 1;']));
    expect(result.docsOnly).toBe(false);
    expect(result.reasons).toEqual(['src/a.ts: non-comment change']);
  });

  it('requires full CI for code after a trailing comment', () => {
    expect(classifyDiff(fileDiff('src/a.ts', ['+foo(); // call foo'])).docsOnly).toBe(false);
  });

  it('requires full CI for config and workflow files, even comments', () => {
    expect(classifyDiff(fileDiff('package.json', ['+  "x": 1'])).docsOnly).toBe(false);
    expect(classifyDiff(fileDiff('.github/workflows/ci.yml', ['+# note'])).docsOnly).toBe(false);
  });

  it('requires full CI for renames, deletions or binaries outside docs', () => {
    const rename = 'diff --git a/src/a.ts b/docs/a.md\nsimilarity index 100%\nrename from src/a.ts\nrename to docs/a.md';
    expect(classifyDiff(rename).docsOnly).toBe(false);
    const binary = 'diff --git a/public/icon.png b/public/icon.png\nBinary files a/public/icon.png and b/public/icon.png differ';
    expect(classifyDiff(binary).docsOnly).toBe(false);
  });
});
