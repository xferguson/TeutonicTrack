import { signal } from '@preact/signals';
import { parseRoute, type Route } from './route';

export type { Route };
export const route = signal<Route>(parseRoute(location.hash));
window.addEventListener('hashchange', () => (route.value = parseRoute(location.hash)));
