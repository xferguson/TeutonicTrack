import { describe, expect, it } from 'vitest';
import { buildBranchGraph, type BranchManifest } from './branchGraph';
import { validateGraph } from './graph';

/** A branch of `n` node files, each with two thread ids. */
function branch(id: string, tier: 'little' | 'core', theme: string, n: number) {
  const files = Array.from({ length: n }, (_, i) => `${id}-${String(i + 1).padStart(2, '0')}.json`);
  return { id, tier, theme, score: 1, files };
}
function filesFor(m: BranchManifest): Record<string, string[]> {
  return Object.fromEntries(m.branches.flatMap((b) => b.files.map((f) => [f, [`${f}-a`, `${f}-b`]])));
}
function stepsTo(g: ReturnType<typeof buildBranchGraph>) {
  const has = new Set(g.nodes.flatMap((n) => n.next));
  const depth = new Map<string, number>();
  let frontier = g.nodes.filter((n) => !has.has(n.id)).map((n) => n.id);
  frontier.forEach((id) => depth.set(id, 0));
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  for (let d = 1; frontier.length; d++) {
    const nxt: string[] = [];
    for (const id of frontier) for (const to of byId.get(id)!.next) if (!depth.has(to)) (depth.set(to, d), nxt.push(to));
    frontier = nxt;
  }
  return depth;
}

describe('buildBranchGraph', () => {
  it('fails clearly with zero branches', () => {
    expect(() => buildBranchGraph({ branches: [] }, {})).toThrow(/no branches/i);
  });

  it('fails clearly on a malformed manifest or missing file', () => {
    expect(() => buildBranchGraph({} as BranchManifest, {})).toThrow(/branches/);
    const m = { branches: [branch('core-verbs', 'core', 'verbs', 1)] };
    expect(() => buildBranchGraph(m, {})).toThrow(/core-verbs-01\.json/);
  });

  it('builds one branch of one node', () => {
    const m = { branches: [branch('core-verbs', 'core', 'verbs', 1)] };
    const g = buildBranchGraph(m, filesFor(m));
    expect(g.nodes).toEqual([
      { id: 'core-verbs-01', title: 'Verbs', kind: 'core', threads: ['core-verbs-01.json-a', 'core-verbs-01.json-b'], next: [] },
    ]);
  });

  it('chains nodes inside a branch, numbered', () => {
    const m = { branches: [branch('core-verbs', 'core', 'verbs', 3)] };
    const g = buildBranchGraph(m, filesFor(m));
    expect(g.nodes.map((n) => n.title)).toEqual(['Verbs 1', 'Verbs 2', 'Verbs 3']);
    expect(g.nodes[0].next).toEqual(['core-verbs-02']);
    expect(g.nodes[2].next).toEqual([]);
  });

  it('opens little branches from the start and uses little kind', () => {
    const m = { branches: [branch('function-time', 'little', 'time', 2), branch('function-place', 'little', 'place-and-motion', 2), branch('core-verbs', 'core', 'verbs', 2)] };
    const g = buildBranchGraph(m, filesFor(m));
    const reached = new Set(g.nodes.flatMap((n) => n.next));
    expect(reached.has('function-time-01')).toBe(false);
    expect(reached.has('function-place-01')).toBe(false);
    expect(reached.has('core-verbs-01')).toBe(true);
    expect(g.nodes.find((n) => n.id === 'function-time-01')!.kind).toBe('little');
    expect(g.nodes.find((n) => n.id === 'function-time-01')!.title).toBe('Little words: time 1');
  });

  it('opens the first branch when there are no little branches', () => {
    const m = { branches: [branch('core-a', 'core', 'verbs', 1), branch('core-b', 'core', 'family', 1)] };
    const g = buildBranchGraph(m, filesFor(m));
    expect(g.nodes[0].next).toEqual(['core-b-01']);
  });

  it('fans many branches out: valid, reachable, <=3 neighbours, rank never costs more steps', () => {
    const little = [branch('function-time', 'little', 'time', 3), branch('function-place', 'little', 'place-and-motion', 1)];
    const core = Array.from({ length: 24 }, (_, i) => branch(`core-t${i}`, 'core', 'verbs', 1 + (i % 4)));
    const m = { branches: [...little, ...core] };
    const files = filesFor(m);
    const g = buildBranchGraph(m, files);
    expect(() => validateGraph(g)).not.toThrow();
    expect(g.nodes.every((n) => n.next.length <= 3)).toBe(true);
    const depth = stepsTo(g);
    expect(depth.size).toBe(g.nodes.length);
    const heads = m.branches.map((b) => depth.get(b.files[0].replace('.json', ''))!);
    for (let i = 1; i < heads.length; i++) expect(heads[i]).toBeGreaterThanOrEqual(heads[i - 1] === 0 ? 0 : heads[i - 1]);
    expect(Math.max(...heads)).toBeLessThan(8);
  });

  it('rejects a thread listed in two nodes', () => {
    const m = { branches: [branch('core-a', 'core', 'verbs', 2)] };
    const files = filesFor(m);
    files['core-a-02.json'] = files['core-a-01.json'];
    expect(() => buildBranchGraph(m, files)).toThrow(/both/);
  });
});
