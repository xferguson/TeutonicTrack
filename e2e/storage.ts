import type { Page } from '@playwright/test';

/**
 * Read a setting straight from the app's IndexedDB, so a test can wait for a save to commit
 * before reloading (the UI updates optimistically, before the write lands).
 */
export function storedSetting(page: Page, key: string): Promise<unknown> {
  return page.evaluate(
    (key) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('settings')) return resolve(undefined);
          const req = db.transaction('settings').objectStore('settings').get(key);
          req.onsuccess = () => {
            resolve(req.result);
            db.close();
          };
          req.onerror = () => reject(req.error);
        };
      }),
    key,
  );
}
