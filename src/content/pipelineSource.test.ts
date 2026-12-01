import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import raw from '../../data/sample/threads.json';
import { createPipelineSource, orderFiles, pipelineSource } from './pipelineSource';
import { validateThreads } from './validate';

const sample = validateThreads(raw);
const functions = sample.filter((t) => t.tier === 'function');
const cores = sample.filter((t) => t.tier === 'core');
const loader = (data: unknown) => () => Promise.resolve(data);

describe('orderFiles', () => {
  it('puts function files first, then core files in numeric order', () => {
    expect(orderFiles(['core-010.json', 'function-pronoun.json', 'core-002.json', 'function-auxiliary.json'])).toEqual([
      'function-auxiliary.json',
      'function-pronoun.json',
      'core-002.json',
      'core-010.json',
    ]);
  });

  it('rejects a file name the pipeline does not produce', () => {
    expect(() => orderFiles(['function-a.json', 'notes.json'])).toThrow(/notes\.json/);
  });
});

describe('createPipelineSource', () => {
  it('concatenates the files in Bodmer order whatever order they were listed in', async () => {
    const source = createPipelineSource({
      'core-001.json': loader(cores),
      'function-pronoun.json': loader(functions),
    });
    expect(await source.loadThreads()).toEqual([...functions, ...cores]);
  });

  it('works with a single file holding a single thread', async () => {
    const source = createPipelineSource({ 'core-001.json': loader([cores[0]]) });
    expect(await source.loadThreads()).toEqual([cores[0]]);
  });

  it('works with many files', async () => {
    const loaders: Record<string, () => Promise<unknown>> = {};
    cores.forEach((t, i) => (loaders[`core-${String(i + 1).padStart(3, '0')}.json`] = loader([t])));
    const out = await createPipelineSource(loaders).loadThreads();
    expect(out).toEqual(cores);
  });

  it('fails clearly when there are no data files, telling how to get them', async () => {
    const source = createPipelineSource({});
    await expect(source.loadThreads()).rejects.toThrow(/no pipeline data.*data\/threads.*Regenerate data/is);
  });

  it('fails naming the file when one is invalid', async () => {
    const bad = [{ ...cores[0], tier: 'nonsense' }];
    const source = createPipelineSource({ 'function-a.json': loader(functions), 'core-001.json': loader(bad) });
    await expect(source.loadThreads()).rejects.toThrow(/core-001\.json.*tier/s);
  });

  it('fails naming the file when one is empty', async () => {
    const source = createPipelineSource({ 'core-001.json': loader([]) });
    await expect(source.loadThreads()).rejects.toThrow(/core-001\.json/);
  });

  it('fails naming the file when it cannot be loaded', async () => {
    const source = createPipelineSource({ 'core-001.json': () => Promise.reject(new Error('offline')) });
    await expect(source.loadThreads()).rejects.toThrow(/core-001\.json.*offline/s);
  });

  it('fails when a thread id repeats across files', async () => {
    const source = createPipelineSource({ 'function-a.json': loader([cores[0]]), 'core-001.json': loader([cores[0]]) });
    await expect(source.loadThreads()).rejects.toThrow(/duplicate/);
  });

  it('serves each file on its own for lazy per-node loading', async () => {
    const source = createPipelineSource({ 'function-a.json': loader(functions), 'core-001.json': loader(cores) });
    expect(source.files).toEqual(['function-a.json', 'core-001.json']);
    expect(await source.loadFile('core-001.json')).toEqual(cores);
    await expect(source.loadFile('core-999.json')).rejects.toThrow(/core-999\.json/);
  });
});

describe('committed data/threads', () => {
  // Vacuously true until the Regenerate data workflow has produced files; then it guards them.
  const dir = new URL('../../data/threads/', import.meta.url);
  const names = existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')) : [];

  it('validates as a whole, and the bundled pipelineSource agrees with the files on disk', async () => {
    const all = orderFiles(names).flatMap((n) => JSON.parse(readFileSync(new URL(n, dir), 'utf8')) as unknown[]);
    if (names.length === 0) {
      await expect(pipelineSource.loadThreads()).rejects.toThrow(/no pipeline data/i);
      return;
    }
    expect(await pipelineSource.loadThreads()).toEqual(validateThreads(all));
  });
});
