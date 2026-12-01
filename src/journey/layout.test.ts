import { describe, expect, it } from 'vitest';
import type { JourneyGraph } from '../contracts/journey';
import { rows } from './layout';

const n = (id: string, next: string[] = []) => ({ id, title: id, kind: 'core' as const, threads: ['t'], next });

describe('rows', () => {
  it('puts roots first and each node one row below its deepest parent', () => {
    // a -> b -> d, a -> c -> d, a -> d
    const graph: JourneyGraph = { nodes: [n('a', ['b', 'c', 'd']), n('b', ['d']), n('c', ['d']), n('d')] };
    expect(rows(graph).map((r) => r.map((x) => x.id))).toEqual([['a'], ['b', 'c'], ['d']]);
  });

  it('keeps several roots in one row, in data order', () => {
    expect(rows({ nodes: [n('a'), n('b')] }).map((r) => r.map((x) => x.id))).toEqual([['a', 'b']]);
  });

  it('handles a single node', () => {
    expect(rows({ nodes: [n('a')] })).toHaveLength(1);
  });
});
