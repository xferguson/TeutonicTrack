import type { JourneyGraph, JourneyNode } from '../contracts/journey';
import { attachSoundNodes, buildSoundNodes, type SoundRuleData } from './soundNodes';
import { nodeTitle } from './themeTitles';

/** `data/journey/branches.json`: branches in priority order, each listing its node files in order. */
export interface BranchManifest {
  branches: ManifestBranch[];
}
export interface ManifestBranch {
  id: string;
  tier: 'little' | 'core';
  theme: string;
  score?: number;
  files: string[];
}

/** How many later branches finishing a branch's first node opens. */
const FAN_OUT = 2;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function checkManifest(m: unknown): asserts m is BranchManifest {
  if (!isRecord(m) || !Array.isArray(m.branches)) throw new Error('Invalid branch manifest: expected an object with a branches array');
  if (m.branches.length === 0) throw new Error('Cannot build journey: the branch manifest has no branches');
  m.branches.forEach((b, i) => {
    const ok =
      isRecord(b) &&
      typeof b.id === 'string' &&
      (b.tier === 'little' || b.tier === 'core') &&
      typeof b.theme === 'string' &&
      Array.isArray(b.files) &&
      b.files.length > 0 &&
      b.files.every((f) => typeof f === 'string');
    if (!ok) throw new Error(`Invalid branch manifest: branch #${i} needs id, tier (little|core), theme and a non-empty files array`);
  });
}

/**
 * Turn the branch manifest into a themed Journey graph. `files` maps each node file name to the
 * thread ids it holds. Inside a branch every node unlocks the next. Little-word branches are open
 * from the start (or the first branch, when there are none); finishing the first node of a branch
 * also opens the heads of up to two later branches, breadth-first in priority order, so the map
 * fans out as a tree: a higher-ranked branch is never deeper than a lower-ranked one and no node
 * unlocks more than three others. With `sound` rule data, sound-rule nodes are added (see
 * `soundNodes.ts`); their threads stay in their theme nodes too. Pure; the result still goes through `validateGraph`.
 */
export function buildBranchGraph(
  manifest: unknown,
  files: Readonly<Record<string, readonly string[]>>,
  sound?: SoundRuleData,
): JourneyGraph {
  checkManifest(manifest);
  const { branches } = manifest;
  const owner = new Map<string, string>();
  const chains: JourneyNode[][] = branches.map((b) =>
    b.files.map((file, i) => {
      const ids = files[file];
      if (!ids) throw new Error(`Cannot build journey: branch "${b.id}" lists "${file}" but it was not loaded`);
      for (const id of ids) {
        const first = owner.get(id);
        if (first !== undefined) throw new Error(`Cannot build journey: thread "${id}" is in both ${first} and ${file}`);
        owner.set(id, file);
      }
      return {
        id: file.replace(/\.json$/, ''),
        title: nodeTitle(b.tier, b.theme, i + 1, b.files.length),
        kind: b.tier,
        threads: [...ids],
        next: [],
      };
    }),
  );
  chains.forEach((chain) => chain.slice(0, -1).forEach((n, i) => n.next.push(chain[i + 1].id)));

  const roots = branches.flatMap((b, i) => (b.tier === 'little' ? [i] : []));
  const queue = roots.length ? roots : [0];
  const placed = new Set(queue);
  for (let q = 0, cursor = 0; q < queue.length; q++) {
    for (let k = 0; k < FAN_OUT; k++) {
      while (cursor < branches.length && placed.has(cursor)) cursor++;
      if (cursor >= branches.length) break;
      chains[queue[q]][0].next.push(chains[cursor][0].id);
      placed.add(cursor);
      queue.push(cursor);
    }
  }
  const nodes = chains.flat();
  if (!sound) return { nodes };
  // Sound-rule nodes draw on core threads in manifest order, which is frequency order: the best proxy the graph sees.
  return {
    nodes: [
      ...nodes,
      ...attachSoundNodes(
        nodes,
        buildSoundNodes(
          nodes.filter((n) => n.kind === 'core'),
          sound.rules,
          sound.titles,
        ),
      ),
    ],
  };
}
