import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(__dirname, 'ready-when-green.sh');

/**
 * A fake `gh` driven by files in `$FAKE_GH_DIR`:
 * - `heads`: one head SHA per line; each call consumes a line (the last one repeats);
 * - `check-<sha>`: the "CI passed" state for that SHA, e.g. `completed success`;
 * - `calls`: every invocation is appended here.
 */
const fakeGh = `#!/usr/bin/env bash
dir="$FAKE_GH_DIR"
echo "$*" >> "$dir/calls"
case "$*" in
  *ready_for_review*) exit 0 ;;
  *check-runs*)
    sha=$(echo "$*" | sed -E 's#.*commits/([^/]+)/check-runs.*#\\1#')
    cat "$dir/check-$sha" 2>/dev/null || true ;;
  *pulls/*)
    head -n1 "$dir/heads"
    if [ "$(wc -l < "$dir/heads")" -gt 1 ]; then tail -n +2 "$dir/heads" > "$dir/heads.tmp"; mv "$dir/heads.tmp" "$dir/heads"; fi ;;
esac
`;

function run(heads: string[], checks: Record<string, string>, extraEnv: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'rwg-'));
  writeFileSync(join(dir, 'gh'), fakeGh);
  chmodSync(join(dir, 'gh'), 0o755);
  writeFileSync(join(dir, 'heads'), heads.join('\n') + '\n');
  writeFileSync(join(dir, 'calls'), '');
  for (const [sha, state] of Object.entries(checks)) writeFileSync(join(dir, `check-${sha}`), state + '\n');
  const result = spawnSync('bash', [SCRIPT, '7'], {
    env: { ...process.env, GH: join(dir, 'gh'), FAKE_GH_DIR: dir, POLL_SECONDS: '0', MAX_POLLS: '5', ...extraEnv },
    encoding: 'utf8',
  });
  const calls = readFileSync(join(dir, 'calls'), 'utf8').split('\n').filter(Boolean);
  return { ...result, calls };
}

const markedReady = (calls: string[]) => calls.some((c) => c.includes('pulls/7/ccr/ready_for_review'));

describe('ready-when-green.sh', () => {
  it('marks the PR ready once CI passed on the head SHA', () => {
    const r = run(['aaa'], { aaa: 'completed success' });
    expect(r.status).toBe(0);
    expect(markedReady(r.calls)).toBe(true);
  });

  it('keeps waiting while CI is still running, then gives up without marking ready', () => {
    const r = run(['aaa'], { aaa: 'in_progress ' }, { MAX_POLLS: '3' });
    expect(r.status).not.toBe(0);
    expect(markedReady(r.calls)).toBe(false);
  });

  it('fails without marking ready when CI failed', () => {
    const r = run(['aaa'], { aaa: 'completed failure' });
    expect(r.status).not.toBe(0);
    expect(markedReady(r.calls)).toBe(false);
  });

  it('never reports green for a superseded commit', () => {
    // Head is aaa (green) when first read, but a push has made it bbb (running) by the next read.
    const r = run(['aaa', 'bbb'], { aaa: 'completed success', bbb: 'in_progress ' }, { MAX_POLLS: '4' });
    expect(markedReady(r.calls)).toBe(false);
  });

  it('marks ready only after confirming the head SHA is unchanged', () => {
    const r = run(['aaa', 'bbb', 'bbb', 'bbb'], { aaa: 'completed success', bbb: 'completed success' });
    expect(r.status).toBe(0);
    expect(markedReady(r.calls)).toBe(true);
    const lastCheck = r.calls.filter((c) => c.includes('check-runs')).at(-1);
    expect(lastCheck).toContain('commits/bbb/');
  });

  it('requires a PR number', () => {
    const out = spawnSync('bash', [SCRIPT], { encoding: 'utf8' });
    expect(out.status).not.toBe(0);
    expect(out.stderr).toMatch(/usage/i);
  });
});
