import { describe, expect, it } from 'vitest';
import type { JourneyNode } from '../contracts/journey';
import { buildBranchGraph } from './branchGraph';
import { validateGraph } from './graph';
import { nodeStates } from './unlock';
import { buildSoundNodes, MIN_RULE_THREADS, ruleIdsOf, SOUND_MAX_THREADS } from './soundNodes';

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);
const tag = (threads: string[], rule: string) => Object.fromEntries(threads.map((t) => [t, [rule]]));
/** Core nodes of five threads each, holding `order` in sequence. */
const coreNodes = (order: string[], size = 5): JourneyNode[] =>
  Array.from({ length: Math.ceil(order.length / size) }, (_, i) => ({
    id: `n${i}`,
    title: `N${i}`,
    kind: 'core' as const,
    threads: order.slice(i * size, (i + 1) * size),
    next: [],
  }));
const TITLES = { 'th-d': 'English th ↔ d', 'f-v': 'English initial f ↔ v' };

describe('ruleIdsOf', () => {
  it('collects each rule once across languages', () => {
    expect(
      ruleIdsOf({
        id: 'x',
        tier: 'core',
        gloss: 'x',
        forms: { en: 'x' },
        rules: { de: ['a', 'b'], nl: ['a'] },
      }),
    ).toEqual(['a', 'b']);
    expect(ruleIdsOf({ id: 'x', tier: 'core', gloss: 'x', forms: { en: 'x' } })).toEqual([]);
  });
});

describe('buildSoundNodes', () => {
  it('makes no node for a rule under the threshold, and none for no rules', () => {
    expect(buildSoundNodes(coreNodes(ids('t', 20)), {}, TITLES)).toEqual([]);
    expect(buildSoundNodes(coreNodes(ids('t', 7)), tag(ids('t', 7), 'th-d'), TITLES)).toEqual([]);
    expect(MIN_RULE_THREADS).toBe(8);
  });

  it('makes one sound node at exactly the threshold', () => {
    const t = ids('t', 8);
    expect(buildSoundNodes(coreNodes(t), tag(t, 'th-d'), TITLES)).toEqual([
      {
        id: 'sound-th-d',
        title: 'Sound rule: English th ↔ d',
        kind: 'sound',
        threads: t,
        next: [],
      },
    ]);
  });

  it('keeps the first 15 threads in order for a common rule', () => {
    const t = ids('t', 40);
    const [node] = buildSoundNodes(coreNodes(t), tag(t, 'th-d'), TITLES);
    expect(node.threads).toEqual(t.slice(0, SOUND_MAX_THREADS));
  });

  it('orders nodes by rule frequency, then by first appearance', () => {
    const a = ids('a', 9);
    const b = ids('b', 12);
    const nodes = buildSoundNodes(coreNodes([...a, ...b]), { ...tag(a, 'th-d'), ...tag(b, 'f-v') }, TITLES);
    expect(nodes.map((n) => n.id)).toEqual(['sound-f-v', 'sound-th-d']);
  });

  it('keeps the rule reachable: swaps in one core node tagged threads when the most frequent are scattered', () => {
    const t = ids('t', 100);
    const scattered = [...t.filter((_, i) => i % 5 === 0).slice(0, 16), 't96', 't97', 't98'];
    const [node] = buildSoundNodes(coreNodes(t), tag(scattered, 'th-d'), TITLES);
    expect(node.threads).toHaveLength(15);
    expect(node.threads).toEqual(expect.arrayContaining(['t96', 't97', 't98']));
    expect(node.threads).toEqual([...node.threads].sort((x, y) => t.indexOf(x) - t.indexOf(y)));
  });

  it('falls back to the rule id when the catalogue has no title', () => {
    const t = ids('t', 8);
    expect(buildSoundNodes(coreNodes(t), tag(t, 'zz'), {})[0].title).toBe('Sound rule: zz');
  });
});

describe('sound nodes in the branch graph', () => {
  const files = {
    'core-a-01.json': ids('a', 5),
    'core-a-02.json': ids('b', 5),
    'core-b-01.json': ids('c', 5),
  };
  const manifest = {
    branches: [
      {
        id: 'core-a',
        tier: 'core',
        theme: 'verbs',
        files: ['core-a-01.json', 'core-a-02.json'],
      },
      {
        id: 'core-b',
        tier: 'core',
        theme: 'animals',
        files: ['core-b-01.json'],
      },
    ],
  };
  const rules = {
    ...tag(['a1', 'a2', 'a3', 'b1', 'b2', 'c1', 'c2', 'c3'], 'th-d'),
  };
  const sound = { rules, titles: TITLES };
  const find = (nodes: JourneyNode[], id: string) => nodes.find((n) => n.id === id)!;

  it('is unchanged without rule data', () => {
    expect(buildBranchGraph(manifest, files).nodes.some((n) => n.kind === 'sound')).toBe(false);
  });

  it('adds a validating sound node whose threads also stay in their theme nodes', () => {
    const g = validateGraph(buildBranchGraph(manifest, files, sound));
    const node = find(g.nodes, 'sound-th-d');
    expect(node.kind).toBe('sound');
    expect(node.threads).toEqual(['a1', 'a2', 'a3', 'b1', 'b2', 'c1', 'c2', 'c3']);
    expect(find(g.nodes, 'core-a-01').threads).toContain('a1');
  });

  it('opens from each core node holding at least three of its threads, and only those', () => {
    const g = buildBranchGraph(manifest, files, sound);
    expect(find(g.nodes, 'core-a-01').next).toContain('sound-th-d');
    expect(find(g.nodes, 'core-b-01').next).toContain('sound-th-d');
    expect(find(g.nodes, 'core-a-02').next).not.toContain('sound-th-d');
  });

  it('is locked until such a node is finished, then unlocked', () => {
    const g = buildBranchGraph(manifest, files, sound);
    expect(nodeStates(g, new Set(['b1', 'b2'])).get('sound-th-d')).toBe('locked');
    expect(nodeStates(g, new Set(ids('a', 5))).get('sound-th-d')).toBe('unlocked');
  });

  it('drops a sound node no core node can open, instead of leaving it open from the start', () => {
    const small = {
      'core-s-01.json': ['p1', 'p2'],
      'core-s-02.json': ['p3', 'p4'],
      'core-s-03.json': ['p5', 'p6'],
      'core-s-04.json': ['p7', 'p8'],
    };
    const m = {
      branches: [
        {
          id: 'core-s',
          tier: 'core',
          theme: 'verbs',
          files: Object.keys(small),
        },
      ],
    };
    const g = buildBranchGraph(m, small, {
      rules: tag(ids('p', 8), 'th-d'),
      titles: TITLES,
    });
    expect(g.nodes.some((n) => n.kind === 'sound')).toBe(false);
  });

  it('never gives a node more than three exits', () => {
    const many: Record<string, string[]> = {};
    for (const t of [...files['core-a-01.json'], ...files['core-b-01.json']]) many[t] = ['th-d', 'f-v', 'p-b'];
    const g = validateGraph(buildBranchGraph(manifest, files, { rules: many, titles: TITLES }));
    expect(g.nodes.every((n) => n.next.length <= 3)).toBe(true);
  });
});
