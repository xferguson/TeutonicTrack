import { describe, expect, it } from 'vitest';
import type { Thread } from '../contracts/content';
import type { JourneyGraph } from '../contracts/journey';
import { loomScope } from './loomScope';

const thread = (id: string) => ({ id }) as Thread;
const threads = ['a', 'b', 'c', 'd'].map(thread);
const graph: JourneyGraph = {
  nodes: [
    { id: 'n1', title: 'First', kind: 'little', threads: ['c', 'a'], next: [] },
    { id: 'n2', title: 'Second', kind: 'core', threads: ['b'], next: [] },
  ],
};

describe('loomScope', () => {
  it('serves every thread when no node is chosen', () => {
    expect(loomScope(graph, threads, null)).toEqual({ node: null, threads });
  });

  it("serves only the chosen node's threads, in the content order", () => {
    const scope = loomScope(graph, threads, 'n1');
    expect(scope.node?.title).toBe('First');
    expect(scope.threads.map((t) => t.id)).toEqual(['a', 'c']);
  });

  it('works for a one-thread node', () => {
    expect(loomScope(graph, threads, 'n2').threads.map((t) => t.id)).toEqual(['b']);
  });

  it('falls back to every thread when the chosen node is not on this map', () => {
    expect(loomScope(graph, threads, 'gone')).toEqual({ node: null, threads });
  });

  it('falls back to every thread while the map is not loaded', () => {
    expect(loomScope(null, threads, 'n1')).toEqual({ node: null, threads });
  });

  it("falls back to every thread when none of the node's threads exist", () => {
    const g: JourneyGraph = { nodes: [{ id: 'x', title: 'X', kind: 'core', threads: ['zzz'], next: [] }] };
    expect(loomScope(g, threads, 'x')).toEqual({ node: null, threads });
  });
});
