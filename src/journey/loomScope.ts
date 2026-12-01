import type { Thread } from '../contracts/content';
import type { JourneyGraph, JourneyNode } from '../contracts/journey';

export interface LoomScope {
  /** The node the Loom is playing, or null when it serves every thread. */
  node: JourneyNode | null;
  threads: Thread[];
}

/**
 * Which threads the Loom serves. With a chosen node on the map, only that node's threads
 * (in content order); otherwise all of them. An unknown node or an empty overlap falls back
 * to all threads rather than leaving the Loom with nothing to play. Pure.
 */
export function loomScope(graph: JourneyGraph | null, threads: Thread[], chosenId: string | null): LoomScope {
  const node = chosenId === null ? undefined : graph?.nodes.find((n) => n.id === chosenId);
  if (!node) return { node: null, threads };
  const ids = new Set(node.threads);
  const scoped = threads.filter((t) => ids.has(t.id));
  return scoped.length === 0 ? { node: null, threads } : { node, threads: scoped };
}
