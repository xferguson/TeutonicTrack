import { sampleSource } from '../content/sampleSource';
import { startJourney } from '../journey/store';
import { activeLangs } from '../settings/store';
import { startShiftLab } from '../shiftlab/store';
import { startScheduling } from '../srs/cardStore';
import { startTapestry } from '../tapestry/store';
import { events } from './events';

export interface StartDeps {
  startScheduling: () => () => void;
  startJourney: () => () => void;
  startTapestry: () => () => void;
  startShiftLab: () => () => void;
}

/** Finds a thread in the app's content (keep in step with the content switch in `src/main.tsx`). */
const findThread = async (id: string) => (await sampleSource.loadThreads()).find((t) => t.id === id);

const realDeps: StartDeps = {
  startScheduling: () => startScheduling(),
  startJourney: () => startJourney(),
  startTapestry: () => startTapestry(events, () => activeLangs.value),
  startShiftLab: () => startShiftLab(events, findThread),
};

let running: (() => void) | null = null;

/**
 * Start the background features that listen to the event bus (card scheduling, the journey,
 * the tapestry, rule exposure) for the whole session, whichever screen is open. The one place they are wired.
 * Calling it again while running returns the same unsubscribe; it never subscribes twice.
 */
export function startApp(deps: StartDeps = realDeps): () => void {
  if (running) return running;
  const stops = [deps.startScheduling(), deps.startJourney(), deps.startTapestry(), deps.startShiftLab()];
  const stop = () => {
    if (running !== stop) return;
    running = null;
    stops.forEach((fn) => fn());
  };
  running = stop;
  return stop;
}
