import { describe, expect, it } from 'vitest';
import type { JourneyGraph } from '../contracts/journey';
import { nodeProgress, nodeStates, startThreadId } from './unlock';

const n = (id: string, threads: string[], next: string[] = []) => ({ id, title: id, kind: 'core' as const, threads, next });

// a -> b, c ; b -> d ; c -> d ; e stands alone
const graph: JourneyGraph = {
  nodes: [n('a', ['a1', 'a2'], ['b', 'c']), n('b', ['b1'], ['d']), n('c', ['c1'], ['d']), n('d', ['d1']), n('e', ['e1'])],
};
const states = (done: string[]) => Object.fromEntries(nodeStates(graph, new Set(done)));

describe('progress saved against ids the content no longer has', () => {
  it('ignores unknown thread ids in states, progress and start thread', () => {
    const stale = new Set(['old-water', 'old-sun', 'a1']);
    expect(Object.fromEntries(nodeStates(graph, stale))).toMatchObject({ a: 'unlocked', b: 'locked' });
    expect(nodeProgress(graph.nodes[0], stale)).toEqual({ done: 1, total: 2 });
    expect(startThreadId(graph.nodes[0], stale)).toBe('a2');
  });
});

describe('nodeStates', () => {
  it('opens only the roots at the start', () => {
    expect(states([])).toEqual({ a: 'unlocked', b: 'locked', c: 'locked', d: 'locked', e: 'unlocked' });
  });

  it('a partly finished node stays unlocked and opens nothing', () => {
    expect(states(['a1'])).toMatchObject({ a: 'unlocked', b: 'locked', c: 'locked' });
  });

  it('finishing a node unlocks all its neighbours', () => {
    expect(states(['a1', 'a2'])).toMatchObject({ a: 'done', b: 'unlocked', c: 'unlocked', d: 'locked' });
  });

  it('a node with several parents opens when any one is done', () => {
    expect(states(['a1', 'a2', 'c1'])).toMatchObject({ c: 'done', d: 'unlocked', b: 'unlocked' });
  });

  it('a node can be done before its parent, if its threads were played anyway', () => {
    expect(states(['d1'])).toMatchObject({ d: 'done', a: 'unlocked' });
  });

  it('ignores completed ids that belong to no node', () => {
    expect(states(['zzz'])).toEqual(states([]));
  });
});

describe('nodeProgress', () => {
  it('counts completed threads of the node only', () => {
    expect(nodeProgress(graph.nodes[0], new Set(['a1', 'b1']))).toEqual({ done: 1, total: 2 });
    expect(nodeProgress(graph.nodes[0], new Set())).toEqual({ done: 0, total: 2 });
  });
});

describe('startThreadId', () => {
  it('is the first thread not yet completed', () => {
    expect(startThreadId(graph.nodes[0], new Set(['a1']))).toBe('a2');
  });

  it('is the first thread when the node is already done, for replay', () => {
    expect(startThreadId(graph.nodes[0], new Set(['a1', 'a2']))).toBe('a1');
  });
});
