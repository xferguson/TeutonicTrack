import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { writeFunctionThreads } from './write.mjs';

const thread = (id: string) => ({ id, tier: 'function' as const, gloss: id, forms: { en: id } });
const tmp = () => mkdtempSync(join(tmpdir(), 'fw-out-'));

describe('writeFunctionThreads', () => {
  it('writes one file per subclass and returns their paths', () => {
    const dir = tmp();
    const files = writeFunctionThreads({ pronoun: [thread('i')], 'adverb-time': [thread('now')] }, dir);
    expect(readdirSync(dir).sort()).toEqual(['function-adverb-time.json', 'function-pronoun.json']);
    expect(files.sort()).toEqual([join(dir, 'function-adverb-time.json'), join(dir, 'function-pronoun.json')]);
    expect(JSON.parse(readFileSync(join(dir, 'function-pronoun.json'), 'utf8'))).toEqual([thread('i')]);
  });

  it('writes nothing for no threads', () => {
    const dir = tmp();
    expect(writeFunctionThreads({}, dir)).toEqual([]);
    expect(readdirSync(dir)).toEqual([]);
  });

  it('creates the output folder and ends files with a newline', () => {
    const dir = join(tmp(), 'nested', 'threads');
    writeFunctionThreads({ article: [thread('the')] }, dir);
    expect(readFileSync(join(dir, 'function-article.json'), 'utf8').endsWith(']\n')).toBe(true);
  });

  it('removes a stale file of a subclass that no longer has threads', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'function-modal.json'), '[]');
    writeFileSync(join(dir, 'draft-cognates.json'), '[]');
    writeFunctionThreads({ article: [thread('the')] }, dir);
    expect(existsSync(join(dir, 'function-modal.json'))).toBe(false);
    expect(existsSync(join(dir, 'draft-cognates.json'))).toBe(true);
  });
});
