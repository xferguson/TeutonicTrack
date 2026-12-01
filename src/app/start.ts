import type { ContentSource } from '../contracts/content';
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

const realDeps = (content: ContentSource): StartDeps => ({
  startScheduling: () => startScheduling(),
  startJourney: () => startJourney(),
  startTapestry: () => startTapestry(events, () => activeLangs.value),
  startShiftLab: () => startShiftLab(events, async (id) => (await content.loadThreads()).find((t) => t.id === id)),
});

let running: (() => void) | null = null;

/**
 * Start the background features that listen to the event bus (card scheduling, the journey,
 * the tapestry, rule exposure) for the whole session, whichever screen is open. The one place they are wired.
 * Calling it again while running returns the same unsubscribe; it never subscribes twice.
 */
export function startApp(content: ContentSource, deps: StartDeps = realDeps(content)): () => void {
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
