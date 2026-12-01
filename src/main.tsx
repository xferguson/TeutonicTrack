import './style.css';
import { render } from 'preact';
import { signal } from '@preact/signals';
import { registerSW } from 'virtual:pwa-register';
import { route, type Route } from './app/router';
import { createWebSpeaker } from './audio/webSpeaker';
import { tracerSource } from './content/tracerSource';
import type { LangCode, Thread } from './contracts/content';
import { LoomScreen } from './screens/LoomScreen';
import { Placeholder } from './screens/Placeholder';
import { SettingsScreen } from './screens/SettingsScreen';
import { loadSettings } from './settings/store';

// Composition root: the only place concrete implementations are chosen.
const content = tracerSource;
const speaker = createWebSpeaker();
const ACTIVE: LangCode[] = ['de', 'nl'];

const threads = signal<Thread[] | null>(null);
const loadError = signal<string | null>(null);
const updateReady = signal(false);

const updateSW = registerSW({ onNeedRefresh: () => (updateReady.value = true) });

const NAV: [Route, string][] = [
  ['loom', 'Loom'],
  ['journey', 'Journey'],
  ['tapestry', 'Tapestry'],
  ['settings', 'Settings'],
];

function Screen() {
  switch (route.value) {
    case 'settings':
      return <SettingsScreen />;
    case 'journey':
      return <Placeholder title="Journey" />;
    case 'tapestry':
      return <Placeholder title="Tapestry" />;
    case 'loom':
      if (loadError.value) return <p role="alert">Could not load words: {loadError.value}</p>;
      if (!threads.value) return <p class="muted">Loading…</p>;
      return <LoomScreen threads={threads.value} active={ACTIVE} speaker={speaker} />;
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
content.loadThreads().then(
  (t) => (threads.value = t),
  (err: unknown) => (loadError.value = String(err)),
);
