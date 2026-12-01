import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadEntries } from './load.mjs';

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'tt-load-'));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const write = (name: string, lines: unknown[]) => {
  const file = join(dir, name);
  writeFileSync(file, lines.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
  return file;
};
const t = (from: string) => ({ name: 'inh', args: { '1': from, '2': 'gem-pro', '3': '*x' } });

describe('loadEntries', () => {
  it('reads and slims the entries of several language files', async () => {
    const de = write('de.jsonl', [{ word: 'Haus', lang_code: 'de', pos: 'noun', etymology_templates: [t('de')] }]);
    const sv = write('sv.jsonl', [{ word: 'hus', lang_code: 'sv', pos: 'noun', etymology_templates: [t('sv')] }]);
    const entries = await loadEntries({ de, sv });
    expect(entries.map((e) => [e.lang, e.word, e.roots])).toEqual([
      ['de', 'Haus', ['gem-pro:x']],
      ['sv', 'hus', ['gem-pro:x']],
    ]);
  });

  it('drops entries that carry nothing the grouping can use (no roots, ancestors or translations)', async () => {
    const de = write('de.jsonl', [
      { word: 'Haus', lang_code: 'de', pos: 'noun' },
      { word: 'Bank', lang_code: 'de', pos: 'noun', etymology_templates: [t('de')] },
    ]);
    expect((await loadEntries({ de })).map((e) => e.word)).toEqual(['Bank']);
  });

  it('is empty for an empty file', async () => {
    expect(await loadEntries({ de: write('de.jsonl', []) })).toEqual([]);
  });

  it('fails on a malformed line, naming the file and line', async () => {
    const de = write('de.jsonl', [{ word: 'Haus', lang_code: 'de', pos: 'noun' }, '{not json']);
    await expect(loadEntries({ de })).rejects.toThrow(/de\.jsonl:2/);
  });

  it('fails when an entry is not in the language its file is for', async () => {
    const de = write('de.jsonl', [{ word: 'hus', lang_code: 'sv', pos: 'noun', etymology_templates: [t('sv')] }]);
    await expect(loadEntries({ de })).rejects.toThrow(/de\.jsonl.*hus.*"sv".*"de"/);
  });

  it('fails when an entry lacks a required field, naming the file', async () => {
    const de = write('de.jsonl', [{ lang_code: 'de', pos: 'noun' }]);
    await expect(loadEntries({ de })).rejects.toThrow(/de\.jsonl.*word/);
  });
});
