import type { Page } from '@playwright/test';

/** Put a value straight into one of the app's IndexedDB stores (the database exists once the app has loaded). */
export function seedStore(page: Page, store: string, key: string, value: unknown) {
  return page.evaluate(
    ({ store, key, value }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).put(value, key);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { store, key, value },
  );
}

/** Open the Shift Lab with the given rules already in the Rulebook (and optionally sound on or some languages off). */
export async function openLabWithLearned(
  page: Page,
  learned: string[],
  opts: { soundOn?: boolean; activeLangs?: string[] } = {},
) {
  await page.goto('#/shift-lab');
  await page.getByRole('heading', { level: 2, name: 'Shift Lab' }).waitFor();
  await seedStore(page, 'rulebook', 'main', { learned });
  if (opts.soundOn) await seedStore(page, 'settings', 'soundOn', true);
  if (opts.activeLangs) await seedStore(page, 'settings', 'activeLangs', opts.activeLangs);
  await page.reload();
}
