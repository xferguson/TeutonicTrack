import type { JourneyGraph, JourneyNode, NodeKind } from '../contracts/journey';

/** Keyed so the compiler flags a kind added to the contract but not here. */
const KIND_SET: Record<NodeKind, true> = { little: true, core: true, drift: true, sound: true };
const KINDS = Object.keys(KIND_SET);
const NODE_KEYS = new Set(['id', 'title', 'kind', 'threads', 'next']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** A themed node is a handful of threads, never a long slog (vision: about 8–15). */
const MAX_THREADS = 15;
const MAX_NEXT = 3;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCleanString = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.trim() === v;

function validateNode(raw: unknown, index: number, known: ReadonlySet<string> | undefined): JourneyNode {
  const label = isRecord(raw) && isCleanString(raw.id) ? ` node "${raw.id}"` : ` node #${index}`;
  const fail = (msg: string): never => {
    throw new Error(`Invalid journey:${label}: ${msg}`);
  };
  if (!isRecord(raw)) return fail('expected an object');
  for (const key of Object.keys(raw)) if (!NODE_KEYS.has(key)) fail(`unknown key "${key}"`);

  if (!isCleanString(raw.id) || !SLUG.test(raw.id)) fail('id must be a kebab-case slug');
  if (!isCleanString(raw.title)) fail('title must be a non-empty trimmed string');
  if (typeof raw.kind !== 'string' || !KINDS.includes(raw.kind)) fail(`kind must be one of ${KINDS.join(', ')}`);

  if (!Array.isArray(raw.threads) || !raw.threads.every(isCleanString)) fail('threads must be an array of thread ids');
  const threads = raw.threads as string[];
  if (threads.length === 0) fail('needs at least one thread');
  if (threads.length > MAX_THREADS) fail(`has ${threads.length} threads; at most ${MAX_THREADS} threads allowed`);
  const seen = new Set<string>();
  for (const t of threads) {
    if (seen.has(t)) fail(`duplicate thread "${t}"`);
    seen.add(t);
    if (known && !known.has(t)) fail(`unknown thread "${t}"`);
  }

  if (!Array.isArray(raw.next) || !raw.next.every(isCleanString)) fail('next must be an array of node ids');
  const next = raw.next as string[];
  if (next.length > MAX_NEXT) fail(`unlocks ${next.length} nodes; at most ${MAX_NEXT}`);
  if (next.includes(raw.id as string)) fail('cannot unlock itself');
  if (new Set(next).size !== next.length) fail('lists a neighbour twice');

  return raw as unknown as JourneyNode;
}

/**
 * Check a journey map from untrusted data. Pass the content's thread ids to also check every
 * node's threads exist. Throws an Error naming the offending node.
 */
export function validateGraph(raw: unknown, knownThreads?: ReadonlySet<string>): JourneyGraph {
  if (!isRecord(raw)) throw new Error('Invalid journey: expected an object with a nodes array');
  if (!Array.isArray(raw.nodes)) throw new Error('Invalid journey: nodes must be an array');
  if (raw.nodes.length === 0) throw new Error('Invalid journey: expected at least one node');

  const nodes = raw.nodes.map((n, i) => validateNode(n, i, knownThreads));
  const ids = new Set<string>();
  for (const n of nodes) {
    if (ids.has(n.id)) throw new Error(`Invalid journey: duplicate node id "${n.id}"`);
    ids.add(n.id);
  }
  for (const n of nodes)
    for (const to of n.next)
      if (!ids.has(to)) throw new Error(`Invalid journey: node "${n.id}": unknown node "${to}" in next`);

  assertAcyclic(nodes);
  return { nodes };
}

/** Depth-first walk; a node met again while still on the path closes a cycle. */
function assertAcyclic(nodes: JourneyNode[]): void {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const state = new Map<string, 'open' | 'closed'>();
  const visit = (id: string, path: string[]): void => {
    if (state.get(id) === 'closed') return;
    if (state.get(id) === 'open') throw new Error(`Invalid journey: cycle ${[...path, id].join(' -> ')}`);
    state.set(id, 'open');
    for (const to of byId.get(id)!.next) visit(to, [...path, id]);
    state.set(id, 'closed');
  };
  for (const n of nodes) visit(n.id, []);
}
