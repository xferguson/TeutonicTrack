import type { JourneyNode } from '../contracts/journey';
import { clearChosen } from './store';

/** Says which Journey node the Loom is playing, with a way back to all threads. */
export function NodeBanner({ node }: { node: JourneyNode }) {
  return (
    <p class="node-banner" role="status">
      Playing: <strong>{node.title}</strong>{' '}
      <button type="button" onClick={clearChosen}>
        All threads
      </button>
    </p>
  );
}
