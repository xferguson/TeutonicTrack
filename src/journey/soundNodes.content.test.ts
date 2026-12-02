import { describe, expect, it } from 'vitest';
import catalogue from '../../data/rules/catalogue.json';
import type { Thread } from '../contracts/content';
import { buildBranchGraph } from './branchGraph';
import { validateGraph } from './graph';
import { assertCoversThreads } from './journeyGraph';
import { ruleIdsOf } from './soundNodes';

const manifest = Object.values(import.meta.glob('../../data/journey/branches.json', { eager: true, import: 'default' }))[0];
const fileThreads = import.meta.glob<Thread[]>('../../data/threads/*.json', { eager: true, import: 'default' });

describe('sound nodes on the real word sheet', () => {
  it('build a valid graph that still covers every thread', () => {
    const byName = Object.fromEntries(Object.entries(fileThreads).map(([p, t]) => [p.split('/').pop()!, t]));
    const files = Object.fromEntries(Object.entries(byName).map(([n, t]) => [n, t.map((x) => x.id)]));
    const rules = Object.fromEntries(Object.values(byName).flatMap((t) => t.map((x) => [x.id, ruleIdsOf(x)])));
    const titles = Object.fromEntries(catalogue.rules.map((r) => [r.id, r.title]));
    const graph = validateGraph(buildBranchGraph(manifest, files, { rules, titles }));
    assertCoversThreads(graph, Object.values(files).flat());
    const sound = graph.nodes.filter((n) => n.kind === 'sound');
    expect(sound.length).toBeGreaterThan(0);
    for (const n of sound) expect(n.threads.length).toBeGreaterThanOrEqual(8);
  });
});
