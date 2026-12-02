import type { JourneyGraph, JourneyNode } from '../contracts/journey';

/** One generated node file (`function-<subclass>.json` or `core-NNN.json`) reduced to the ids it holds. */
export interface NodeFile {
  name: string;
  ids: string[];
}

/** Matches the pipeline's own node size (scripts/data/build.mjs NODE_SIZE); a bigger file is split into parts this size. */
const NODE_SIZE = 12;
/** The validator's ceiling: a file at or under this stays one node. */
const MAX_NODE = 15;
const FILE_NAME = /^(function|core)-(.+)\.json$/;

function titleOf(kind: 'function' | 'core', rest: string): string {
  if (kind === 'function') return `Little words: ${rest}`;
  const n = Number(rest);
  return `Core words ${Number.isInteger(n) ? n : rest}`;
}

/**
 * Turn the pipeline's node files, already in Bodmer order, into a Journey graph: one node per file
 * (a file over 15 threads becomes a chain of parts of at most 12), each unlocking the next.
 * Pure. The result still goes through `validateGraph` at the screen; this throws on input it cannot map.
 */
export function buildGraph(files: readonly NodeFile[]): JourneyGraph {
  const owner = new Map<string, string>();
  const nodes: JourneyNode[] = [];

  for (const f of files) {
    const m = FILE_NAME.exec(f.name);
    if (!m) throw new Error(`Cannot build journey: unexpected file "${f.name}" (expected function-*.json or core-*.json)`);
    for (const id of f.ids) {
      const first = owner.get(id);
      if (first !== undefined) throw new Error(`Cannot build journey: thread "${id}" is in both ${first} and ${f.name}`);
      owner.set(id, f.name);
    }
    if (f.ids.length === 0) continue;

    const kind = m[1] as 'function' | 'core';
    const stem = f.name.slice(0, -'.json'.length);
    const title = titleOf(kind, m[2]);
    const parts: string[][] = [];
    if (f.ids.length <= MAX_NODE) parts.push(f.ids);
    else for (let i = 0; i < f.ids.length; i += NODE_SIZE) parts.push(f.ids.slice(i, i + NODE_SIZE));
    parts.forEach((threads, i) =>
      nodes.push({
        id: i === 0 ? stem : `${stem}-${i + 1}`,
        title: i === 0 ? title : `${title} (${i + 1})`,
        kind: kind === 'function' ? 'little' : 'core',
        threads: [...threads],
        next: [],
      }),
    );
  }

  if (nodes.length === 0) throw new Error('Cannot build journey: no threads in any data file');
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].next = [nodes[i + 1].id];
  return { nodes };
}
