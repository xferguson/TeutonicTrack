import type { Page } from '@playwright/test';
import { injectFields, OPENING_THREAD_MARKER } from './injectFields';

/**
 * Add fields to the opening sample thread ("and") by rewriting the bundled content,
 * since the shipped sample threads carry no why text or rule tags yet.
 * Needs `test.use({ serviceWorkers: 'block' })`, so the rewritten bundle is what runs.
 */
export async function tagOpeningThread(page: Page, fields: string) {
  let applied = 0;
  await page.route('**/assets/*.js', async (route) => {
    const res = await route.fetch();
    const source = await res.text();
    const tagged = source.includes(OPENING_THREAD_MARKER);
    if (tagged) applied++;
    await route.fulfill({ response: res, body: tagged ? injectFields(source, fields) : source });
  });
  return {
    /** Call after page.goto: fails loudly if no script had the thread to tag. */
    assertApplied() {
      if (applied === 0)
        throw new Error(`tagOpeningThread: bundle format changed, no script contained ${OPENING_THREAD_MARKER}`);
    },
  };
}
