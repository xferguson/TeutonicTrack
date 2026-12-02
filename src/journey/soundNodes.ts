import type { Thread } from '../contracts/content';
import type { JourneyNode } from '../contracts/journey';
import { soundTitle } from './themeTitles';

/** A rule needs at least this many tagged threads to earn a node of its own. */
export const MIN_RULE_THREADS = 8;
/** A sound node holds at most this many threads (the validator's limit for a themed node). */
export const SOUND_MAX_THREADS = 15;
/** A sound node opens once a core node holds at least this many of its threads. */
export const UNLOCK_THREADS = 3;
/** The validator allows a node at most this many exits. */
const MAX_NEXT = 3;

/** Rule data for the graph builder: rule ids per thread id, and catalogue titles per rule id. */
export interface SoundRuleData {
  rules: Readonly<Record<string, readonly string[]>>;
  titles: Readonly<Record<string, string>>;
}

/** Every rule id a thread's forms show, each once, across all languages. */
export function ruleIdsOf(thread: Thread): string[] {
  return [...new Set(Object.values(thread.rules ?? {}).flat())];
}

/**
 * One node per rule tagging at least eight threads of the core nodes, holding fifteen at most. The
 * nodes are in the learner's order (the manifest's, which is frequency-ordered), so "first" means
 * "most frequent". The first fifteen are used, unless no core node holds three of them (the usual
 * case, since a rule's frequent words scatter): then the earliest core node with three tagged
 * threads brings its own, and the most frequent fill the rest, so the node can always be opened.
 * Nodes come most-tagged rule first. Pure; `next` is left empty for `attachSoundNodes`.
 */
export function buildSoundNodes(
  core: readonly JourneyNode[],
  rules: SoundRuleData['rules'],
  titles: SoundRuleData['titles'],
): JourneyNode[] {
  const order = core.flatMap((n) => n.threads);
  const rank = new Map(order.map((id, i) => [id, i]));
  const byRule = new Map<string, string[]>();
  for (const id of order) for (const rule of new Set(rules[id] ?? [])) byRule.set(rule, [...(byRule.get(rule) ?? []), id]);

  const pick = (tagged: string[]): string[] => {
    const top = tagged.slice(0, SOUND_MAX_THREADS);
    const holds = (n: JourneyNode, set: readonly string[]) => n.threads.filter((t) => set.includes(t)).length >= UNLOCK_THREADS;
    if (core.some((n) => holds(n, top))) return top;
    const anchor = core.find((n) => holds(n, tagged));
    if (!anchor) return top;
    const own = anchor.threads.filter((t) => tagged.includes(t)).slice(0, SOUND_MAX_THREADS);
    const chosen = new Set([...own, ...tagged.filter((t) => !own.includes(t))].slice(0, SOUND_MAX_THREADS));
    return [...chosen].sort((x, y) => rank.get(x)! - rank.get(y)!);
  };

  return [...byRule]
    .filter(([, tagged]) => tagged.length >= MIN_RULE_THREADS)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([rule, tagged]) => ({
      id: `sound-${rule}`,
      title: soundTitle(titles[rule] ?? rule),
      kind: 'sound' as const,
      threads: pick(tagged),
      next: [],
    }));
}

/**
 * Hang each sound node off every core node holding at least three of its threads, so finishing any
 * one opens it. Core nodes already at the exit limit are skipped; a sound node nothing can open is
 * dropped, since an unreachable node would otherwise be open from the start. Mutates the core
 * nodes' `next` and returns the sound nodes that were attached.
 */
export function attachSoundNodes(nodes: JourneyNode[], sound: JourneyNode[]): JourneyNode[] {
  const core = nodes.filter((n) => n.kind === 'core');
  return sound.filter((s) => {
    const mine = new Set(s.threads);
    const parents = core.filter((n) => n.next.length < MAX_NEXT && n.threads.filter((t) => mine.has(t)).length >= UNLOCK_THREADS);
    parents.forEach((p) => p.next.push(s.id));
    return parents.length > 0;
  });
}
