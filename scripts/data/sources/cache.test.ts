import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchCached } from './cache.mjs';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const ok = (body: string) => new Response(body, { status: 200 });

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tt-cache-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('fetchCached', () => {
  it('downloads once, stores the file and a checksum sidecar, and reports the digest', async () => {
    const fetchFn = vi.fn(async () => ok('hello\n'));
    const file = join(dir, 'a.txt');
    const r = await fetchCached({ url: 'https://example.test/a.txt', file, fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(r).toEqual({ file, sha256: sha('hello\n'), fromCache: false });
    expect(readFileSync(file, 'utf8')).toBe('hello\n');
    expect(readFileSync(`${file}.sha256`, 'utf8').trim()).toBe(sha('hello\n'));
  });

  it('reruns offline: a cached file is verified and the network is not touched', async () => {
    const file = join(dir, 'a.txt');
    await fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => ok('hello\n') });
    const fetchFn = vi.fn(async () => {
      throw new Error('network must not be used');
    });
    const r = await fetchCached({ url: 'https://example.test/a.txt', file, fetchFn });
    expect(fetchFn).not.toHaveBeenCalled();
    expect(r.fromCache).toBe(true);
    expect(r.sha256).toBe(sha('hello\n'));
  });

  it('fails when a cached file no longer matches its recorded checksum', async () => {
    const file = join(dir, 'a.txt');
    await fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => ok('hello\n') });
    writeFileSync(file, 'tampered\n');
    await expect(
      fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => ok('hello\n') }),
    ).rejects.toThrow(/checksum mismatch.*a\.txt/i);
  });

  it('fails when the download does not match a pinned checksum, and keeps nothing', async () => {
    const file = join(dir, 'a.txt');
    await expect(
      fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => ok('hello\n'), expectedSha256: sha('other') }),
    ).rejects.toThrow(/checksum mismatch/i);
    expect(existsSync(file)).toBe(false);
    expect(existsSync(`${file}.sha256`)).toBe(false);
    expect(existsSync(`${file}.part`)).toBe(false);
  });

  it('fails when a cached file does not match a pinned checksum', async () => {
    const file = join(dir, 'a.txt');
    await fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => ok('hello\n') });
    await expect(
      fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => ok('x'), expectedSha256: sha('other') }),
    ).rejects.toThrow(/checksum mismatch/i);
  });

  it('accepts a matching pinned checksum', async () => {
    const file = join(dir, 'a.txt');
    const r = await fetchCached({
      url: 'https://example.test/a.txt',
      file,
      fetchFn: async () => ok('hello\n'),
      expectedSha256: sha('hello\n'),
    });
    expect(r.fromCache).toBe(false);
  });

  it('refetches when the file exists without a sidecar (an interrupted earlier run)', async () => {
    const file = join(dir, 'a.txt');
    writeFileSync(file, 'half');
    const fetchFn = vi.fn(async () => ok('whole\n'));
    const r = await fetchCached({ url: 'https://example.test/a.txt', file, fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(r.fromCache).toBe(false);
    expect(readFileSync(file, 'utf8')).toBe('whole\n');
  });

  it('fails clearly on an HTTP error and leaves no cache entry', async () => {
    const file = join(dir, 'a.txt');
    await expect(
      fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => new Response('no', { status: 404 }) }),
    ).rejects.toThrow(/example\.test\/a\.txt.*HTTP 404/);
    expect(existsSync(file)).toBe(false);
  });

  it('surfaces a network failure with the url, and leaves no cache entry', async () => {
    const file = join(dir, 'a.txt');
    await expect(
      fetchCached({
        url: 'https://example.test/a.txt',
        file,
        fetchFn: async () => {
          throw new TypeError('fetch failed');
        },
      }),
    ).rejects.toThrow(/example\.test\/a\.txt.*fetch failed/);
    expect(existsSync(file)).toBe(false);
  });

  it('creates missing cache directories', async () => {
    const file = join(dir, 'deep', 'er', 'a.txt');
    await fetchCached({ url: 'https://example.test/a.txt', file, fetchFn: async () => ok('x') });
    expect(readFileSync(file, 'utf8')).toBe('x');
  });
});
