/** What a node is about; drives its label and colour on the map. */
export type NodeKind = 'little' | 'core' | 'drift' | 'sound';

/** One themed stop on the Journey: a set of threads, and the nodes that open once it is finished. */
export interface JourneyNode {
  id: string;
  title: string;
  kind: NodeKind;
  /** Thread ids, in the order the learner meets them. */
  threads: string[];
  /** Ids of the neighbours this node unlocks (1–3, or none at a dead end). */
  next: string[];
}

/** The map: a directed acyclic graph. Nodes nothing leads to are open from the start. */
export interface JourneyGraph {
  nodes: JourneyNode[];
}

export type NodeState = 'done' | 'unlocked' | 'locked';
