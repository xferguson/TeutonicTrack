import type { Page } from '@playwright/test';

/** Put values straight into one of the app's IndexedDB stores (the database exists once the app has loaded). */
export function seedEntries(page: Page, store: string, entries: [key: string, value: unknown][]) {
  return page.evaluate(
    ({ store, entries }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(store, 'readwrite');
          for (const [key, value] of entries) tx.objectStore(store).put(value, key);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { store, entries },
  );
}

/** Put one value into an IndexedDB store. */
export function seedStore(page: Page, store: string, key: string, value: unknown) {
  return seedEntries(page, store, [[key, value]]);
}

/**
 * Read one value from an IndexedDB store; undefined when absent (or when the store does not exist yet).
 * Lets a test wait for a save to commit before reloading (the UI updates optimistically, before the write lands).
 */
export function readStore<T = unknown>(page: Page, store: string, key: string): Promise<T | undefined> {
  return page.evaluate(
    ({ store, key }) =>
      new Promise<T | undefined>((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains(store)) {
            db.close();
            return resolve(undefined);
          }
          const req = db.transaction(store).objectStore(store).get(key);
          req.onsuccess = () => {
            db.close();
            resolve(req.result as T | undefined);
          };
          req.onerror = () => reject(req.error);
        };
      }),
    { store, key },
  );
}

/** Read a setting from the settings store. */
export const storedSetting = (page: Page, key: string) => readStore(page, 'settings', key);

/** A stored card as the scheduler writes it, already reviewed once (so the word counts as seen). */
export function seenCard(threadId: string, lang: string) {
  const now = new Date().toISOString();
  return {
    id: `${threadId}:${lang}`,
    threadId,
    lang,
    due: now,
    stability: 3,
    difficulty: 5,
    scheduled_days: 3,
    learning_steps: 0,
    reps: 1,
    lapses: 0,
    state: 2,
    last_review: now,
  };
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
