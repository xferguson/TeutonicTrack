import type { Thread } from './thread';

/** Where threads come from. The sample set and the pipeline output both implement this. */
export interface ContentSource {
  /** Validated threads. Rejects with a clear error if the data is invalid. */
  threads(): Promise<Thread[]>;
}
