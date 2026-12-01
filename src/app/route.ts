export type Route = 'loom' | 'settings' | 'journey' | 'tapestry';
const ROUTES: readonly Route[] = ['loom', 'settings', 'journey', 'tapestry'];

/** Map a location hash to a route; anything unknown goes to the Loom. */
export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'loom';
}
