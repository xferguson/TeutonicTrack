import type { ContentSource, Thread } from '../contracts/content';
import { validateThreads } from './validate';

/** Loads one generated file's parsed JSON (untrusted until validated). */
export type FileLoader = () => Promise<unknown>;

export interface PipelineSource extends ContentSource {
  /** File names in Bodmer order (function words, then core words). One file per Journey node. */
  readonly files: string[];
  /** Load and validate a single node's file, for lazy per-node loading. */
  loadFile(name: string): Promise<Thread[]>;
}

const FILE_NAME = /^(function|core)-.+\.json$/;
const HOW_TO_GET_DATA =
  'Run the "Regenerate data" workflow from the Actions tab, merge its PR, then rebuild (see data/threads/README.md).';

/** Function files first (alphabetical), then core files in numeric order. Rejects names the pipeline never writes. */
export function orderFiles(names: readonly string[]): string[] {
  for (const n of names)
    if (!FILE_NAME.test(n)) throw new Error(`Invalid content: unexpected file "${n}" in data/threads (expected function-*.json or core-*.json)`);
  const rank = (n: string) => (n.startsWith('function-') ? 0 : 1);
  return [...names].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'en', { numeric: true }));
}

/**
 * A ContentSource over generated per-node files. Pure: the loaders are injected, so tests pass fakes
 * and the real one passes Vite's lazy glob. Every file is validated at this boundary and errors name the file.
 */
export function createPipelineSource(loaders: Record<string, FileLoader>): PipelineSource {
  const files = orderFiles(Object.keys(loaders));

  async function loadFile(name: string): Promise<Thread[]> {
    const load = loaders[name];
    if (!load) throw new Error(`Invalid content: no data file "${name}" (have: ${files.join(', ') || 'none'})`);
    let json: unknown;
    try {
      json = await load();
    } catch (err) {
      throw new Error(`Could not load data file "${name}": ${err instanceof Error ? err.message : String(err)}`);
    }
    try {
      return validateThreads(json);
    } catch (err) {
      throw new Error(`Data file "${name}": ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return {
    files,
    loadFile,
    async loadThreads() {
      if (files.length === 0) throw new Error(`No pipeline data found in data/threads/. ${HOW_TO_GET_DATA}`);
      const perFile = await Promise.all(files.map(loadFile));
      // validate the whole again: ids and English clues must also be unique across files
      return validateThreads(perFile.flat());
    },
  };
}

/**
 * The real files. Vite turns each into its own lazy chunk, so the service worker precaches them
 * (workbox globs `**\/*.js`) and nothing is fetched at runtime. Empty until data/threads has files.
 */
const globbed = import.meta.glob('../../data/threads/*.json', { import: 'default' }) as Record<string, FileLoader>;
export const pipelineSource: PipelineSource = createPipelineSource(
  Object.fromEntries(Object.entries(globbed).map(([path, load]) => [path.slice(path.lastIndexOf('/') + 1), load])),
);
