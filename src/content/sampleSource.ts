import type { ContentSource } from '../contracts/content';
import raw from '../../data/sample/threads.json';
import { validateThreads } from './validate';

/**
 * Hand-compiled sample threads (data/sample/threads.json), in Bodmer's priority order.
 * Bundled by Vite, so they are precached with the app shell and work offline.
 * Validated at the boundary: a bad edit to the JSON fails loudly, naming the thread.
 */
export const sampleSource: ContentSource = {
  loadThreads: async () => validateThreads(raw),
};
