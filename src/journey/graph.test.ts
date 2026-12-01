import { describe, expect, it } from 'vitest';
import { sampleSource } from '../content/sampleSource';
import { SAMPLE_GRAPH } from './sampleGraph';
import { validateGraph } from './graph';

const node = (id: string, next: string[] = [], threads: string[] = ['a']) => ({
  id,
  title: id.toUpperCase(),
  kind: 'core',
  threads,
  next,
});

describe('validateGraph', () => {
  it('accepts a branching graph and returns it', () => {
    const raw = { nodes: [node('a', ['b', 'c']), node('b', ['d']), node('c', ['d']), node('d')] };
    expect(validateGraph(raw)).toEqual(raw);
  });

  it('accepts a single node', () => {
    expect(validateGraph({ nodes: [node('a')] }).nodes).toHaveLength(1);
  });

  it('rejects a non-object, a missing node list and an empty graph', () => {
    expect(() => validateGraph(null)).toThrow(/Invalid journey: expected an object/);
    expect(() => validateGraph({})).toThrow(/nodes must be an array/);
    expect(() => validateGraph({ nodes: [] })).toThrow(/at least one node/);
  });

  it('rejects a bad node, naming it', () => {
    expect(() => validateGraph({ nodes: [{ ...node('a'), kind: 'weird' }] })).toThrow(/node "a".*kind/);
    expect(() => validateGraph({ nodes: [{ ...node('a'), title: '' }] })).toThrow(/node "a".*title/);
    expect(() => validateGraph({ nodes: [{ ...node('A B') }] })).toThrow(/slug/);
    expect(() => validateGraph({ nodes: [{ ...node('a'), extra: 1 }] })).toThrow(/unknown key "extra"/);
    expect(() => validateGraph({ nodes: ['x'] })).toThrow(/node #0: expected an object/);
  });

  it('rejects duplicate node ids', () => {
    expect(() => validateGraph({ nodes: [node('a'), node('a')] })).toThrow(/duplicate node id "a"/);
  });

  it('rejects empty, oversized or duplicated thread lists', () => {
    expect(() => validateGraph({ nodes: [node('a', [], [])] })).toThrow(/node "a".*at least one thread/);
    const sixteen = Array.from({ length: 16 }, (_, i) => `t${i}`);
    expect(() => validateGraph({ nodes: [node('a', [], sixteen)] })).toThrow(/at most 15 threads/);
    expect(() => validateGraph({ nodes: [node('a', [], ['x', 'x'])] })).toThrow(/duplicate thread "x"/);
    expect(() => validateGraph({ nodes: [node('a', [], [''])] })).toThrow(/thread ids/);
  });

  it('rejects 4 or more neighbours, unknown, self and repeated links', () => {
    const four = { nodes: [node('a', ['b', 'c', 'd', 'e']), node('b'), node('c'), node('d'), node('e')] };
    expect(() => validateGraph(four)).toThrow(/node "a".*at most 3/);
    expect(() => validateGraph({ nodes: [node('a', ['zz'])] })).toThrow(/node "a".*unknown node "zz"/);
    expect(() => validateGraph({ nodes: [node('a', ['a'])] })).toThrow(/node "a".*itself/);
    expect(() => validateGraph({ nodes: [node('a', ['b', 'b']), node('b')] })).toThrow(/node "a".*twice/);
  });

  it('rejects a cycle, since no node of it could ever open', () => {
    expect(() => validateGraph({ nodes: [node('a', ['b']), node('b', ['a'])] })).toThrow(/cycle/);
  });

  it('checks thread ids against the content when it is given', () => {
    const raw = { nodes: [node('a', [], ['water', 'nope'])] };
    expect(() => validateGraph(raw, new Set(['water']))).toThrow(/node "a".*unknown thread "nope"/);
    expect(validateGraph(raw)).toBeTruthy();
  });
});

describe('the sample graph', () => {
  it('is valid against the sample content, and every thread has a node', async () => {
    const threads = await sampleSource.loadThreads();
    const ids = new Set(threads.map((t) => t.id));
    const graph = validateGraph(SAMPLE_GRAPH, ids);
    const covered = new Set(graph.nodes.flatMap((n) => n.threads));
    for (const id of ids) expect(covered.has(id), `thread "${id}" is in no node`).toBe(true);
  });

  it('starts with the little words and branches from there', () => {
    const graph = validateGraph(SAMPLE_GRAPH);
    const targets = new Set(graph.nodes.flatMap((n) => n.next));
    const roots = graph.nodes.filter((n) => !targets.has(n.id));
    expect(roots.map((r) => r.kind)).toEqual(['little']);
    expect(roots[0].next.length).toBeGreaterThanOrEqual(2);
  });
});
