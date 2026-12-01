import type { JourneyGraph, JourneyNode, NodeState } from '../contracts/journey';
import { rows } from '../journey/layout';
import { chooseNode, chosen, completed, journeyError, journeyLoaded } from '../journey/store';
import { nodeProgress, nodeStates, startThreadId } from '../journey/unlock';
import { setLoomThread } from '../settings/store';
import '../journey/journey.css';

const KIND_LABEL: Record<JourneyNode['kind'], string> = {
  little: 'Little words',
  core: 'Core words',
  drift: 'Drifted words',
  sound: 'Sound rule',
};

function choose(node: JourneyNode) {
  chooseNode(node.id);
  void setLoomThread(startThreadId(node, completed.value));
  location.hash = '#/loom';
}

function NodeButton({ node, state }: { node: JourneyNode; state: NodeState }) {
  const { done, total } = nodeProgress(node, completed.value);
  return (
    <button
      type="button"
      class={`node ${state}`}
      data-kind={node.kind}
      disabled={state === 'locked'}
      aria-current={chosen.value === node.id ? 'true' : undefined}
      aria-label={`${node.title}, ${state}, ${done} of ${total} threads`}
      onClick={() => choose(node)}
    >
      <span class="kind">{KIND_LABEL[node.kind]}</span>{' '}
      <span class="title">{node.title}</span>{' '}
      <span class="state">{state}</span>{' '}
      <span class="count">
        {done} of {total}
      </span>
    </button>
  );
}

/** The graph comes already validated against the content (see loadJourneyGraph). */
export function JourneyScreen({ graph }: { graph: JourneyGraph }) {
  if (!journeyLoaded.value) return <p class="muted">Loading…</p>;

  const states = nodeStates(graph, completed.value);
  return (
    <section class="journey" aria-label="The Journey">
      <h2>Journey</h2>
      <p class="muted">Finish a node to open the ones beyond it, then choose your route.</p>
      {journeyError.value && <p role="alert">{journeyError.value}</p>}
      <div class="map">
        {rows(graph).map((row, i) => (
          <>
            {i > 0 && <div class="plait" aria-hidden="true" />}
            <ul class="row">
              {row.map((node) => (
                <li>
                  <NodeButton node={node} state={states.get(node.id)!} />
                </li>
              ))}
            </ul>
          </>
        ))}
      </div>
    </section>
  );
}
