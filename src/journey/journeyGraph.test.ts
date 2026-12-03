import { describe, expect, it } from 'vitest';
import raw from '../../data/sample/threads.json';
import { createPipelineSource, type PipelineSource } from '../content/pipelineSource';
import { sampleSource } from '../content/sampleSource';
import { validateThreads } from '../content/validate';
import type { Thread } from '../contracts/content';
import { assertCoversThreads, loadJourneyGraph } from './journeyGraph';
import { validateGraph } from './graph';

const sample = validateThreads(raw);
const loader = (data: unknown) => () => Promise.resolve(data);
const chunk = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, (i + 1) * n));

/** The sample threads laid out the way the pipeline would write them. */
function fixtureSource(threads: Thread[] = sample): PipelineSource {
  const fn = threads.filter((t) => t.tier === 'function');
  const core = threads.filter((t) => t.tier !== 'function');
  const loaders: Record<string, () => Promise<unknown>> = {};
  if (fn.length) loaders['function-pronoun.json'] = loader(fn);
  chunk(core, 12).forEach((c, i) => (loaders[`core-${String(i + 1).padStart(3, '0')}.json`] = loader(c)));
  return createPipelineSource(loaders);
}

describe('loadJourneyGraph', () => {
  it('uses the sample graph for the sample source and covers exactly its threads', async () => {
    const threads = await sampleSource.loadThreads();
    const graph = await loadJourneyGraph(sampleSource, threads, null);
    expect(graph.nodes.map((n) => n.id)).toContain('little-words');
    expect(graph.nodes.flatMap((n) => n.threads).sort()).toEqual(threads.map((t) => t.id).sort());
  });

  it('builds the graph from the node files of a pipeline source', async () => {
    const source = fixtureSource();
    const threads = await source.loadThreads();
    const graph = await loadJourneyGraph(source, threads, null);
    expect(graph.nodes[0].id).toBe('function-pronoun');
    expect(graph.nodes.at(-1)!.next).toEqual([]);
    expect(() => validateGraph(graph, new Set(threads.map((t) => t.id)))).not.toThrow();
    expect(graph.nodes.flatMap((n) => n.threads).sort()).toEqual(threads.map((t) => t.id).sort());
  });

  it('works for a pipeline with a single file', async () => {
    const one = sample.slice(0, 1);
    const source = createPipelineSource({ 'core-001.json': loader(one) });
    const graph = await loadJourneyGraph(source, await source.loadThreads(), null);
    expect(graph.nodes).toHaveLength(1);
  });

  it('fails clearly when the pipeline has no files', async () => {
    await expect(loadJourneyGraph(createPipelineSource({}), [], null)).rejects.toThrow(/no threads/i);
  });

  it('fails loudly when the graph names a thread that was not loaded', async () => {
    const source = fixtureSource();
    const threads = (await source.loadThreads()).slice(1);
    await expect(loadJourneyGraph(source, threads, null)).rejects.toThrow(/graph names thread/);
  });

  it('fails loudly when a loaded thread is missing from the graph', async () => {
    const source = fixtureSource();
    const extra: Thread = { ...sample[0], id: 'zzz-extra', forms: { en: 'zzz-extra' } };
    const threads = [...(await source.loadThreads()), extra];
    await expect(loadJourneyGraph(source, threads, null)).rejects.toThrow(/not in the journey graph/);
  });
});

describe('loadJourneyGraph with a branch manifest', () => {
  const manifest = {
    branches: [
      { id: 'function-time', tier: 'little', theme: 'time', files: ['function-time-01.json'] },
      { id: 'core-verbs', tier: 'core', theme: 'verbs', files: ['core-verbs-01.json', 'core-verbs-02.json'] },
    ],
  };
  const fn = sample.filter((t) => t.tier === 'function').slice(0, 2);
  const core = sample.filter((t) => t.tier !== 'function').slice(0, 4);
  const source = () =>
    createPipelineSource({
      'function-time-01.json': loader(fn),
      'core-verbs-01.json': loader(core.slice(0, 2)),
      'core-verbs-02.json': loader(core.slice(2)),
    });

  it('builds the themed graph from the manifest', async () => {
    const s = source();
    const graph = await loadJourneyGraph(s, await s.loadThreads(), manifest);
    expect(graph.nodes.map((n) => n.title)).toEqual(['Little words: time', 'Verbs 1', 'Verbs 2']);
    expect(graph.nodes[0].next).toEqual(['core-verbs-01']);
  });

  it('still insists the graph covers exactly the loaded threads', async () => {
    const s = source();
    const threads = (await s.loadThreads()).slice(1);
    await expect(loadJourneyGraph(s, threads, manifest)).rejects.toThrow(/graph names thread/);
  });

  it('ignores a manifest for a non-pipeline source', async () => {
    const threads = await sampleSource.loadThreads();
    const graph = await loadJourneyGraph(sampleSource, threads, manifest);
    expect(graph.nodes.map((n) => n.id)).toContain('little-words');
  });

  it('fails clearly when the manifest names a file the source lacks', async () => {
    const s = createPipelineSource({ 'function-time-01.json': loader(fn) });
    await expect(loadJourneyGraph(s, fn, manifest)).rejects.toThrow(/core-verbs-01\.json/);
  });
});

describe('loadJourneyGraph adds sound-rule nodes from the threads it is given', () => {
  // nine core words that all show English th ↔ d, in one node: enough for a sound node and for unlocking it
  const tagged: Thread[] = Array.from({ length: 9 }, (_, i) => ({
    id: `th-word-${i + 1}`,
    tier: 'core',
    gloss: `th word ${i + 1}`,
    forms: { en: `th word ${i + 1}` },
    rules: { de: ['th-d'] },
  }));
  const manifest = { branches: [{ id: 'core-verbs', tier: 'core', theme: 'verbs', files: ['core-verbs-01.json'] }] };

  it('builds a sound node titled from the rule catalogue, opened by the core node that holds its words', async () => {
    const s = createPipelineSource({ 'core-verbs-01.json': loader(tagged) });
    const graph = await loadJourneyGraph(s, await s.loadThreads(), manifest);
    const sound = graph.nodes.find((n) => n.kind === 'sound');
    expect(sound).toMatchObject({ id: 'sound-th-d', title: 'Sound rule: English th ↔ d' });
    expect(graph.nodes.find((n) => n.id === 'core-verbs-01')!.next).toContain('sound-th-d');
  });
});

describe('assertCoversThreads', () => {
  const graph = { nodes: [{ id: 'a', title: 'A', kind: 'core' as const, threads: ['x', 'y'], next: [] }] };

  it('passes when the sets match', () => {
    expect(() => assertCoversThreads(graph, ['y', 'x'])).not.toThrow();
  });

  it('lists the offending ids in both directions', () => {
    expect(() => assertCoversThreads(graph, ['x'])).toThrow(/graph names thread.*"y"/);
    expect(() => assertCoversThreads(graph, ['x', 'y', 'z'])).toThrow(/not in the journey graph.*"z"/);
  });
});
