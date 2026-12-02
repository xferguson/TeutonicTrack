import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchSources } from './fetch-sources.mjs';
import { frequencyUrl, kaikkiUrl, SOURCE_LANGS } from './urls.mjs';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tt-src-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

/** A fake network: every URL answers with a body naming the URL. Never touches the real network. */
const fakeFetch = () => vi.fn(async (url: string) => new Response(`body of ${url}\n`, { status: 200 }));

describe('source URLs', () => {
  it('covers English plus the seven target languages', () => {
    expect([...SOURCE_LANGS].sort()).toEqual(['af', 'da', 'de', 'en', 'is', 'nb', 'nl', 'sv']);
  });

  it('builds kaikki.org per-language extract URLs, encoding names with spaces and diacritics', () => {
    expect(kaikkiUrl('de')).toBe('https://kaikki.org/dictionary/German/kaikki.org-dictionary-German.jsonl');
    expect(kaikkiUrl('nb')).toBe(
      'https://kaikki.org/dictionary/Norwegian%20Bokm%C3%A5l/kaikki.org-dictionary-NorwegianBokm%C3%A5l.jsonl',
    );
  });

  it('rejects an unknown language code', () => {
    expect(() => kaikkiUrl('xx')).toThrow(/unknown language.*xx/i);
  });

  it('builds the FrequencyWords URL on raw.githubusercontent.com', () => {
    expect(frequencyUrl('en')).toBe(
      'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt',
    );
  });
});

describe('fetchSources', () => {
  it('fetches every kaikki extract and the English frequency list into the cache dir', async () => {
    const fetchFn = fakeFetch();
    const r = await fetchSources({ cacheDir: dir, fetchFn });
    expect(fetchFn).toHaveBeenCalledTimes(SOURCE_LANGS.length + 1);
    expect(Object.keys(r.kaikki).sort()).toEqual([...SOURCE_LANGS].sort());
    expect(readFileSync(r.kaikki.de!.file, 'utf8')).toBe(`body of ${kaikkiUrl('de')}\n`);
    expect(readFileSync(r.frequency.en!.file, 'utf8')).toBe(`body of ${frequencyUrl('en')}\n`);
    expect(r.kaikki.de!.file.startsWith(dir)).toBe(true);
  });

  it('is fully offline on the second run', async () => {
    await fetchSources({ cacheDir: dir, fetchFn: fakeFetch() });
    const offline = vi.fn(async () => {
      throw new Error('network must not be used');
    });
    const r = await fetchSources({ cacheDir: dir, fetchFn: offline });
    expect(offline).not.toHaveBeenCalled();
    expect(r.kaikki.is!.fromCache).toBe(true);
    expect(r.frequency.en!.fromCache).toBe(true);
  });

  it('can be limited to some languages', async () => {
    const fetchFn = fakeFetch();
    const r = await fetchSources({ cacheDir: dir, fetchFn, langs: ['en', 'de'] });
    expect(Object.keys(r.kaikki).sort()).toEqual(['de', 'en']);
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  it('names the failing source when one download is refused', async () => {
    const fetchFn = vi.fn(async (url: string) =>
      url.includes('Swedish') ? new Response('', { status: 403 }) : new Response('x\n', { status: 200 }),
    );
    await expect(fetchSources({ cacheDir: dir, fetchFn })).rejects.toThrow(/Swedish.*HTTP 403/);
  });

  it('passes pinned checksums through', async () => {
    await expect(
      fetchSources({ cacheDir: dir, fetchFn: fakeFetch(), langs: ['de'], pins: { de: '0'.repeat(64) } }),
    ).rejects.toThrow(/checksum mismatch/i);
  });
});
