import { expect, type Page } from '@playwright/test';
import { injectFields, OPENING_THREAD_CHUNK, OPENING_THREAD_MARKER } from './injectFields';

/**
 * Give the opening thread ("not") a `why` text by rewriting the bundled content.
 * Only `why` needs this: no sheet thread carries one yet.
 * TODO: delete this rewrite (and injectFields.ts) once the content pipeline ships `why` text
 * in the sample threads; the specs can then open a thread that has one, as `openOnThread` does for rules.
 * Needs `test.use({ serviceWorkers: 'block' })`, so the rewritten bundle is what runs.
 */
export async function withOpeningWhy(page: Page, why: string) {
  let applied = 0;
  await page.route(OPENING_THREAD_CHUNK, async (route) => {
    const res = await route.fetch();
    const source = await res.text();
    const tagged = source.includes(OPENING_THREAD_MARKER);
    if (tagged) applied++;
    await route.fulfill({ response: res, body: tagged ? injectFields(source, `why:\`${why}\``) : source });
  });
  return {
    /** Call after page.goto: fails loudly if no script had the thread to tag. */
    async assertApplied() {
      await expect.poll(() => applied, { message: "waiting for the opening thread's chunk to load" }).toBeGreaterThan(0).catch(() => undefined);
      if (applied === 0)
        throw new Error(`withOpeningWhy: bundle format changed, no script contained ${OPENING_THREAD_MARKER}`);
    },
  };
}

/** Open the Loom on a real sample thread by saving its place, as the app does, then reloading. */
export async function openOnThread(page: Page, threadId: string) {
  const clue = page.getByRole('button', { name: /^English corner: / });
  await page.goto('#/loom');
  await clue.waitFor();
  await page.evaluate(
    (id) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('settings', 'readwrite');
          tx.objectStore('settings').put(id, 'loomThread');
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    threadId,
  );
  await page.reload();
  await clue.waitFor();
}
