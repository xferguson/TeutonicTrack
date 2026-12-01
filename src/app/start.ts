import { startJourney } from '../journey/store';
import { activeLangs } from '../settings/store';
import { startScheduling } from '../srs/cardStore';
import { startTapestry } from '../tapestry/store';
import { events } from './events';

export interface StartDeps {
  startScheduling: () => () => void;
  startJourney: () => () => void;
  startTapestry: () => () => void;
}

const realDeps: StartDeps = {
  startScheduling: () => startScheduling(),
  startJourney: () => startJourney(),
  startTapestry: () => startTapestry(events, () => activeLangs.value),
};

let running: (() => void) | null = null;

/**
 * Start the background features that listen to the event bus (card scheduling, the journey,
 * the tapestry) for the whole session, whichever screen is open. The one place they are wired.
 * Calling it again while running returns the same unsubscribe; it never subscribes twice.
 */
export function startApp(deps: StartDeps = realDeps): () => void {
  if (running) return running;
  const stops = [deps.startScheduling(), deps.startJourney(), deps.startTapestry()];
  const stop = () => {
    if (running !== stop) return;
    running = null;
    stops.forEach((fn) => fn());
  };
  running = stop;
  return stop;
}
