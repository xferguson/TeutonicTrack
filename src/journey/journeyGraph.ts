import type { PipelineSource } from '../content/pipelineSource';
import type { ContentSource, Thread } from '../contracts/content';
import type { JourneyGraph } from '../contracts/journey';
import { buildGraph } from './buildGraph';
import { validateGraph } from './graph';
import { SAMPLE_GRAPH } from './sampleGraph';

const isPipelineSource = (s: ContentSource): s is PipelineSource =>
  Array.isArray((s as Partial<PipelineSource>).files) && typeof (s as Partial<PipelineSource>).loadFile === 'function';

const quote = (ids: string[]) => ids.map((i) => `"${i}"`).join(', ');

/** The graph and the loaded threads must name exactly the same ids; throws listing the strays either way. */
export function assertCoversThreads(graph: JourneyGraph, threadIds: Iterable<string>): void {
  const loaded = new Set(threadIds);
  const inGraph = new Set(graph.nodes.flatMap((n) => n.threads));
  const phantom = [...inGraph].filter((id) => !loaded.has(id));
  if (phantom.length) throw new Error(`Invalid journey: graph names thread(s) the content does not have: ${quote(phantom)}`);
  const orphan = [...loaded].filter((id) => !inGraph.has(id));
  if (orphan.length) throw new Error(`Invalid journey: thread(s) not in the journey graph: ${quote(orphan)}`);
}

/**
 * The single place that picks the Journey graph for the active content source: a pipeline source
 * gets one built from its node files, anything else (the sample) its hand-made graph. The result is
 * validated and must cover exactly `threads`.
 */
export async function loadJourneyGraph(source: ContentSource, threads: readonly Thread[]): Promise<JourneyGraph> {
  const raw: unknown = isPipelineSource(source)
    ? buildGraph(await Promise.all(source.files.map(async (name) => ({ name, ids: (await source.loadFile(name)).map((t) => t.id) }))))
    : SAMPLE_GRAPH;
  const ids = threads.map((t) => t.id);
  const graph = validateGraph(raw);
  assertCoversThreads(graph, ids);
  return graph;
}
