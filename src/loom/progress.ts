import type { Thread } from '../contracts/content';

/** The thread after `current`, wrapping from the last back to the first. */
export function nextIndex(current: number, count: number): number {
  return (current + 1) % count;
}

/** Where the Loom resumes: the saved thread if it still exists, else the first thread. */
export function startIndex(threads: Thread[], savedId: string | null): number {
  const i = savedId === null ? -1 : threads.findIndex((t) => t.id === savedId);
  return i < 0 ? 0 : i;
}
