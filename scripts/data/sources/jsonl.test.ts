import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseJsonl, readJsonlFile } from './jsonl.mjs';

describe('readJsonlFile', () => {
  const withFile = async (text: string, fn: (file: string) => Promise<void>) => {
    const dir = mkdtempSync(join(tmpdir(), 'tt-jsonl-'));
    try {
      const file = join(dir, 'x.jsonl');
      writeFileSync(file, text);
      await fn(file);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  };
  const collect = async (file: string) => {
    const out: unknown[] = [];
    for await (const e of readJsonlFile(file)) out.push(e);
    return out;
  };

  it('streams the objects of a file', async () => {
    await withFile('{"word":"a"}\n\n{"word":"b"}\n', async (file) => {
      expect(await collect(file)).toEqual([{ word: 'a' }, { word: 'b' }]);
    });
  });

  it('fails on a malformed line, naming the file and the line', async () => {
    await withFile('{"word":"a"}\n{bad\n', async (file) => {
      await expect(collect(file)).rejects.toThrow(/x\.jsonl:2.*not valid JSON/);
    });
  });
});

describe('parseJsonl', () => {
  it('parses one object per line', () => {
    expect(parseJsonl('{"word":"a"}\n{"word":"b"}\n', 'de.jsonl')).toEqual([{ word: 'a' }, { word: 'b' }]);
  });

  it('returns an empty list for empty input', () => {
    expect(parseJsonl('', 'de.jsonl')).toEqual([]);
    expect(parseJsonl('\n\n', 'de.jsonl')).toEqual([]);
  });

  it('handles a single line without a trailing newline and CRLF endings', () => {
    expect(parseJsonl('{"word":"a"}', 'x')).toEqual([{ word: 'a' }]);
    expect(parseJsonl('{"word":"a"}\r\n{"word":"b"}\r\n', 'x')).toEqual([{ word: 'a' }, { word: 'b' }]);
  });

  it('skips blank lines but still counts them for line numbers', () => {
    expect(() => parseJsonl('{"word":"a"}\n\n{oops}\n', 'de.jsonl')).toThrow(/de\.jsonl:3/);
  });

  it('names the source and line of malformed JSON', () => {
    expect(() => parseJsonl('{"word":"a"}\n{"word":\n', 'nl.jsonl')).toThrow(/nl\.jsonl:2.*not valid JSON/);
  });

  it('rejects lines that are valid JSON but not objects', () => {
    expect(() => parseJsonl('[1,2]\n', 'sv.jsonl')).toThrow(/sv\.jsonl:1.*object/);
    expect(() => parseJsonl('"hi"\n', 'sv.jsonl')).toThrow(/sv\.jsonl:1.*object/);
  });
});
