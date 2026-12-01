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

/** Read one value from an IndexedDB store; undefined when absent. */
export function readStore<T = unknown>(page: Page, store: string, key: string): Promise<T | undefined> {
  return page.evaluate(
    ({ store, key }) =>
      new Promise<T | undefined>((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const req = open.result.transaction(store).objectStore(store).get(key);
          req.onsuccess = () => {
            open.result.close();
            resolve(req.result as T | undefined);
          };
          req.onerror = () => reject(req.error);
        };
      }),
    { store, key },
  );
}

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
