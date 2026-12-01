import './style.css';
import { render } from 'preact';
import { signal } from '@preact/signals';
import { registerSW } from 'virtual:pwa-register';
import { LoomScreen } from './screens/Loom';
import { SettingsScreen } from './screens/Settings';
import { JourneyScreen } from './screens/Journey';
import { TapestryScreen } from './screens/Tapestry';

// Composition root: the only place that wires concrete implementations to screens.

const ROUTES = {
  loom: { label: 'Loom', Screen: LoomScreen },
  journey: { label: 'Journey', Screen: JourneyScreen },
  tapestry: { label: 'Tapestry', Screen: TapestryScreen },
  settings: { label: 'Settings', Screen: SettingsScreen },
} as const;
type RouteId = keyof typeof ROUTES;

const parse = (): RouteId => {
  const id = location.hash.replace(/^#\/?/, '');
  return id in ROUTES ? (id as RouteId) : 'loom';
};
const route = signal<RouteId>(parse());
window.addEventListener('hashchange', () => (route.value = parse()));

const needRefresh = signal(false);
const updateSW = registerSW({ onNeedRefresh: () => (needRefresh.value = true) });

function App() {
  const { Screen } = ROUTES[route.value];
  return (
    <main id="app">
      <header>
        <h1>TeutonicTrack</h1>
        <nav aria-label="Main">
          {(Object.keys(ROUTES) as RouteId[]).map((id) => (
            <a href={`#/${id}`} aria-current={route.value === id ? 'page' : undefined}>
              {ROUTES[id].label}
            </a>
          ))}
        </nav>
      </header>
      <Screen />
      {needRefresh.value && (
        <div class="banner">
          A new version is available.
          <button type="button" onClick={() => void updateSW(true)}>Reload</button>
        </div>
      )}
    </main>
  );
}

render(<App />, document.body);
