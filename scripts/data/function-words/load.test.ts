import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { functionEntry } from './entry.mjs';
import { loadFunctionEntries } from './load.mjs';

const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'en.jsonl');

function tmpFile(text: string) {
  const file = join(mkdtempSync(join(tmpdir(), 'fw-')), 'kaikki-en.jsonl');
  writeFileSync(file, text);
  return file;
}

describe('functionEntry', () => {
  it('reuses the D2 reduction and adds categories from the entry and its senses', () => {
    const e = functionEntry(
      {
        word: 'can',
        lang_code: 'en',
        pos: 'verb',
        categories: [{ name: 'English auxiliary verbs' }],
        senses: [{ glosses: ['to be able to'], categories: [{ name: 'English modal verbs' }, 'English verbs'] }],
        translations: [{ lang_code: 'de', word: 'können' }],
      },
      'x.jsonl',
    );
    expect(e).toMatchObject({ word: 'can', lang: 'en', pos: 'verb', gloss: 'to be able to' });
    expect(e.translations).toEqual([{ lang: 'de', word: 'können' }]);
    expect(e.categories).toEqual(['English auxiliary verbs', 'English modal verbs', 'English verbs']);
  });

  it('has no categories when none are given', () => {
    expect(functionEntry({ word: 'in', lang_code: 'en', pos: 'prep' }, 'x').categories).toEqual([]);
  });

  it('fails clearly on a malformed category list', () => {
    expect(() => functionEntry({ word: 'in', lang_code: 'en', pos: 'prep', categories: 'oops' }, 'x.jsonl')).toThrow(
      /x\.jsonl: "in": "categories" is not a list/,
    );
  });

  it('fails clearly when the part of speech is missing', () => {
    expect(() => functionEntry({ word: 'in', lang_code: 'en' }, 'x.jsonl')).toThrow(/"in": missing "pos"/);
  });
});

describe('loadFunctionEntries', () => {
  it('reads every entry of the fixture', async () => {
    const entries = await loadFunctionEntries(fixture);
    expect(entries.length).toBe(23);
    expect(entries.find((e) => e.word === 'and')?.categories).toContain('English conjunctions');
  });

  it('returns nothing for an empty file', async () => {
    expect(await loadFunctionEntries(tmpFile(''))).toEqual([]);
  });

  it('names the file and line of a malformed line', async () => {
    const file = tmpFile('{"word":"a","lang_code":"en","pos":"art"}\n{not json\n');
    await expect(loadFunctionEntries(file)).rejects.toThrow(/kaikki-en\.jsonl:2: line is not valid JSON/);
  });

  it('rejects an entry of another language', async () => {
    const file = tmpFile('{"word":"und","lang_code":"de","pos":"conj"}\n');
    await expect(loadFunctionEntries(file)).rejects.toThrow(/"und" has lang_code "de", expected "en"/);
  });
});
