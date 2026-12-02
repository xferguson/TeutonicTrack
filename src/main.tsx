import './style.css';
import { render } from 'preact';
import { signal } from '@preact/signals';
import { registerSW } from 'virtual:pwa-register';
import { offlineReady } from './app/pwa';
import { route, type Route } from './app/router';
import { startApp } from './app/start';
import { createWebSpeaker } from './audio/webSpeaker';
import { pipelineSource } from './content/pipelineSource';
import { sampleSource } from './content/sampleSource';
import type { ContentSource, Thread } from './contracts/content';
import type { JourneyGraph } from './contracts/journey';
import { loadJourneyGraph } from './journey/journeyGraph';
import { loomScope } from './journey/loomScope';
import { NodeBanner } from './journey/NodeBanner';
import { chosen } from './journey/store';
import { JourneyScreen } from './screens/JourneyScreen';
import { DriftScreen } from './screens/DriftScreen';
import { LoomScreen } from './screens/LoomScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ShiftLabScreen } from './screens/ShiftLabScreen';
import { TapestryScreen } from './screens/TapestryScreen';
import { activeLangs, loadSettings, settingsLoaded } from './settings/store';
import { requestPersistentStorage } from './storage';

// Composition root: the only place concrete implementations are chosen.
// THE content switch. Until the Regenerate data workflow has committed data/threads/*.json this must stay
// `sampleSource`; to serve the full catalogue change it to `pipelineSource` (a missing or invalid file then shows an error).
const content: ContentSource = sampleSource;
void pipelineSource; // keeps the generated data in the bundle graph, so flipping is the one-line change above
const speaker = createWebSpeaker();

const threads = signal<Thread[] | null>(null);
const graph = signal<JourneyGraph | null>(null);
const loadError = signal<string | null>(null);
const updateReady = signal(false);

const updateSW = registerSW({
  onNeedRefresh: () => (updateReady.value = true),
  onOfflineReady: () => (offlineReady.value = true),
  onRegistered: (reg) => {
    if (reg?.active) offlineReady.value = true;
  },
});

const NAV: [Route, string][] = [
  ['loom', 'Loom'],
  ['journey', 'Journey'],
  ['tapestry', 'Tapestry'],
  ['shift-lab', 'Shift Lab'],
  ['drift', 'Drift'],
  ['settings', 'Settings'],
];

/** The Loom plays the chosen Journey node's threads, or every thread when none is chosen. */
function Loom({ all }: { all: Thread[] }) {
  const { node, threads } = loomScope(graph.value, all, chosen.value);
  return (
    <>
      {node && <NodeBanner node={node} />}
      <LoomScreen
        key={`${node?.id ?? ''}|${activeLangs.value.join()}`}
        threads={threads}
        active={activeLangs.value}
        speaker={speaker}
      />
    </>
  );
}

function Screen() {
  switch (route.value) {
    case 'settings':
      return <SettingsScreen />;
    case 'journey':
      if (loadError.value) return <p role="alert">Could not load the journey map: {loadError.value}</p>;
      if (!graph.value) return <p class="muted">Loading…</p>;
      return <JourneyScreen graph={graph.value} />;
    case 'tapestry':
      return <TapestryScreen threads={threads.value ?? []} />;
    case 'shift-lab':
      return <ShiftLabScreen speaker={speaker} threads={threads.value} />;
    case 'drift':
      return <DriftScreen speaker={speaker} />;
    case 'loom':
      if (loadError.value) return <p role="alert">Could not load words: {loadError.value}</p>;
      if (!threads.value || !settingsLoaded.value) return <p class="muted">Loading…</p>;
      return <Loom all={threads.value} />;
  }
}

function App() {
  return (
    <>
      <header class="masthead">
        <h1>TeutonicTrack</h1>
        <nav aria-label="Main">
          {NAV.map(([r, label]) => (
            <a href={`#/${r}`} aria-current={route.value === r ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        <Screen />
      </main>
      {updateReady.value && (
        <div class="banner" role="status">
          A new version is available.
          <button type="button" onClick={() => void updateSW(true)}>
            Reload
          </button>
        </div>
      )}
    </>
  );
}

render(<App />, document.getElementById('app')!);

void loadSettings().catch((err) => console.error('settings unavailable', err));
// Background features listen to the event bus for the whole session, whichever screen is open.
startApp(content);
// Ask once at startup so the learner's progress isn't evicted under storage pressure.
void requestPersistentStorage().catch((err) => console.error('persistent storage request failed', err));
content
  .loadThreads()
  .then(async (t) => {
    graph.value = await loadJourneyGraph(content, t); // whichever source is active; throws if the two disagree
    threads.value = t;
  })
  .catch((err: unknown) => (loadError.value = String(err)));
