import type { JourneyGraph, JourneyNode, NodeState } from '../contracts/journey';

/** How many of the node's threads the learner has finished. */
export function nodeProgress(node: JourneyNode, completed: ReadonlySet<string>): { done: number; total: number } {
  return { done: node.threads.filter((t) => completed.has(t)).length, total: node.threads.length };
}

/**
 * Each node's state. Done: every thread finished. Unlocked: open to play, because nothing leads
 * to it or a node leading to it is done. Locked: otherwise. Pure.
 */
export function nodeStates(graph: JourneyGraph, completed: ReadonlySet<string>): Map<string, NodeState> {
  const isDone = (n: JourneyNode) => {
    const { done, total } = nodeProgress(n, completed);
    return done === total;
  };
  const doneIds = new Set(graph.nodes.filter(isDone).map((n) => n.id));
  const opened = new Set(graph.nodes.filter((n) => doneIds.has(n.id)).flatMap((n) => n.next));
  const hasParent = new Set(graph.nodes.flatMap((n) => n.next));

  return new Map(
    graph.nodes.map((n): [string, NodeState] => [
      n.id,
      doneIds.has(n.id) ? 'done' : !hasParent.has(n.id) || opened.has(n.id) ? 'unlocked' : 'locked',
    ]),
  );
}

/** Where the Loom should begin for this node: the first unfinished thread, or the first one when replaying. */
export function startThreadId(node: JourneyNode, completed: ReadonlySet<string>): string {
  return node.threads.find((t) => !completed.has(t)) ?? node.threads[0];
}
