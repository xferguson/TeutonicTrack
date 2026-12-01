import { describe, expect, it } from 'vitest';
import { buildGraph, type NodeFile } from './buildGraph';
import { validateGraph } from './graph';

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
const file = (name: string, n: number): NodeFile => ({ name, ids: ids(name.replace(/\W/g, ''), n) });

describe('buildGraph', () => {
  it('makes one node per file, chained in the given order, and passes the validator', () => {
    const graph = buildGraph([file('function-pronoun.json', 5), file('function-verb.json', 4), file('core-001.json', 12)]);
    expect(graph.nodes.map((n) => n.id)).toEqual(['function-pronoun', 'function-verb', 'core-001']);
    expect(graph.nodes.map((n) => n.next)).toEqual([['function-verb'], ['core-001'], []]);
    expect(graph.nodes[2].threads).toHaveLength(12);
    expect(() => validateGraph(graph)).not.toThrow();
  });

  it('labels function files as little words and core files as core words', () => {
    const graph = buildGraph([file('function-pronoun.json', 2), file('core-003.json', 2)]);
    expect(graph.nodes[0]).toMatchObject({ kind: 'little', title: 'Little words: pronoun' });
    expect(graph.nodes[1]).toMatchObject({ kind: 'core', title: 'Core words 3' });
  });

  it('handles a single file holding a single thread', () => {
    const graph = buildGraph([file('core-001.json', 1)]);
    expect(graph.nodes).toHaveLength(1);
    expect(graph.nodes[0].next).toEqual([]);
  });

  it('splits a file with more than 15 threads into chained nodes of at most 12', () => {
    const graph = buildGraph([file('function-noun.json', 30), file('core-001.json', 3)]);
    expect(graph.nodes.map((n) => n.threads.length)).toEqual([12, 12, 6, 3]);
    expect(graph.nodes.map((n) => n.id)).toEqual(['function-noun', 'function-noun-2', 'function-noun-3', 'core-001']);
    expect(graph.nodes[1].title).toBe('Little words: noun (2)');
    expect(graph.nodes[2].next).toEqual(['core-001']);
    expect(() => validateGraph(graph)).not.toThrow();
  });

  it('keeps a file of exactly 15 threads whole, and splits one of 16', () => {
    expect(buildGraph([file('core-001.json', 15)]).nodes.map((n) => n.threads.length)).toEqual([15]);
    expect(buildGraph([file('core-001.json', 16)]).nodes.map((n) => n.threads.length)).toEqual([12, 4]);
  });

  it('keeps every thread exactly once, in order', () => {
    const files = [file('function-a.json', 20), file('core-001.json', 12), file('core-002.json', 7)];
    const flat = buildGraph(files).nodes.flatMap((n) => n.threads);
    expect(flat).toEqual(files.flatMap((f) => f.ids));
  });

  it('skips empty files and fails clearly when nothing is left', () => {
    const graph = buildGraph([{ name: 'function-x.json', ids: [] }, file('core-001.json', 2)]);
    expect(graph.nodes.map((n) => n.id)).toEqual(['core-001']);
    expect(() => buildGraph([])).toThrow(/no threads/i);
    expect(() => buildGraph([{ name: 'core-001.json', ids: [] }])).toThrow(/no threads/i);
  });

  it('rejects a file name the pipeline never writes, naming it', () => {
    expect(() => buildGraph([file('notes.json', 2)])).toThrow(/notes\.json/);
  });

  it('fails loudly on a thread id that appears in two files', () => {
    const dup = [{ name: 'core-001.json', ids: ['a'] }, { name: 'core-002.json', ids: ['a'] }];
    expect(() => buildGraph(dup)).toThrow(/"a".*core-001\.json.*core-002\.json/);
  });
});
