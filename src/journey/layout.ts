import type { JourneyGraph, JourneyNode } from '../contracts/journey';

/**
 * Group nodes into rows for drawing: roots on top, every other node one row below its deepest
 * parent, so links always run downward. Needs an acyclic graph (validateGraph checks). Pure.
 */
export function rows(graph: JourneyGraph): JourneyNode[][] {
  const parents = new Map<string, string[]>(graph.nodes.map((n) => [n.id, []]));
  for (const n of graph.nodes) for (const to of n.next) parents.get(to)!.push(n.id);
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));

  const depth = new Map<string, number>();
  const depthOf = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    const d = Math.max(-1, ...parents.get(id)!.map(depthOf)) + 1;
    depth.set(id, d);
    return d;
  };

  const out: JourneyNode[][] = [];
  for (const n of graph.nodes) (out[depthOf(n.id)] ??= []).push(byId.get(n.id)!);
  return out;
}
