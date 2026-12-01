import { signal } from '@preact/signals';

export type Route = 'loom' | 'settings' | 'journey' | 'tapestry';
const ROUTES: Route[] = ['loom', 'settings', 'journey', 'tapestry'];

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return (ROUTES as string[]).includes(name) ? (name as Route) : 'loom';
}

export const route = signal<Route>(parseRoute(location.hash));
window.addEventListener('hashchange', () => (route.value = parseRoute(location.hash)));
