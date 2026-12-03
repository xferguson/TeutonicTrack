import type { PipelineSource } from '../content/pipelineSource';
import type { ContentSource, Thread } from '../contracts/content';
import type { JourneyGraph } from '../contracts/journey';
import { ruleCatalogue } from '../loom/roundEndRules';
import { buildBranchGraph, type BranchManifest } from './branchGraph';
import { buildGraph } from './buildGraph';
import { validateGraph } from './graph';
import { SAMPLE_GRAPH } from './sampleGraph';
import { ruleIdsOf, type SoundRuleData } from './soundNodes';

const isPipelineSource = (s: ContentSource): s is PipelineSource =>
  Array.isArray((s as Partial<PipelineSource>).files) && typeof (s as Partial<PipelineSource>).loadFile === 'function';

/** The generated branch manifest, when the pipeline has written one (the glob is empty until then). */
const bundled = Object.values(import.meta.glob('../../data/journey/branches.json', { eager: true, import: 'default' }))[0] ?? null;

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
 * gets a themed graph from the branch manifest when there is one (else a chain built from its node
 * files), anything else (the sample) its hand-made graph. The result is validated and must cover
 * exactly `threads`. `manifest` defaults to the bundled one; tests pass their own, or null for none.
 */
export async function loadJourneyGraph(
  source: ContentSource,
  threads: readonly Thread[],
  manifest: unknown = bundled,
): Promise<JourneyGraph> {
  const raw: unknown = isPipelineSource(source) ? await fromPipeline(source, manifest, soundData(threads)) : SAMPLE_GRAPH;
  const ids = threads.map((t) => t.id);
  const graph = validateGraph(raw);
  assertCoversThreads(graph, ids);
  return graph;
}

/** The sound-rule tags of the loaded threads and the catalogue's rule titles, for the sound-rule nodes. */
function soundData(threads: readonly Thread[]): SoundRuleData {
  return {
    rules: Object.fromEntries(threads.map((t) => [t.id, ruleIdsOf(t)])),
    titles: Object.fromEntries(ruleCatalogue.rules.map((r) => [r.id, r.title])),
  };
}

async function fromPipeline(source: PipelineSource, manifest: unknown, sound: SoundRuleData): Promise<JourneyGraph> {
  if (manifest == null) {
    return buildGraph(await Promise.all(source.files.map(async (name) => ({ name, ids: (await source.loadFile(name)).map((t) => t.id) }))));
  }
  const names = (manifest as Partial<BranchManifest>).branches?.flatMap((b) => (Array.isArray(b?.files) ? b.files : [])) ?? [];
  const loaded = await Promise.all(names.map(async (name) => [name, (await source.loadFile(name)).map((t) => t.id)] as const));
  return buildBranchGraph(manifest, Object.fromEntries(loaded), sound);
}
