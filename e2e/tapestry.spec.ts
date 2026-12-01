import { expect, test } from '@playwright/test';
import { solveRound } from './loom';

const cloth = (page: import('@playwright/test').Page) => page.getByRole('img', { name: /rows? woven/ });

test('an empty tapestry explains how to weave the first row', async ({ page }) => {
  await page.goto('#/tapestry');
  await expect(page.getByRole('heading', { name: 'Tapestry' })).toBeVisible();
  await expect(page.getByText(/Open the Loom and place each word/)).toBeVisible();
  await expect(cloth(page)).toHaveCount(0);
});

test('a finished round becomes a row that survives a reload', async ({ page }) => {
  await page.goto('#/loom');
  const thread = await solveRound(page);

  await page.getByRole('link', { name: 'Tapestry' }).click();
  await expect(cloth(page)).toHaveAccessibleName(new RegExp(`^1 row woven\\. ${thread.gloss}: German, Dutch\\.$`));
  await expect(page.getByText(/Open the Loom and place each word/)).toHaveCount(0);

  // wait for the save to land before reloading
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          new Promise((resolve) => {
            const open = indexedDB.open('teutonictrack');
            open.onsuccess = () => {
              const db = open.result;
              const req = db.transaction('tapestry').objectStore('tapestry').get('main');
              req.onsuccess = () => {
                resolve(req.result?.rows?.length);
                db.close();
              };
            };
          }),
      ),
    )
    .toBe(1);

  await page.reload();
  await expect(cloth(page)).toHaveAccessibleName(/^1 row woven\./);
});

test('rows grow as more rounds are woven', async ({ page }) => {
  await page.goto('#/loom');
  await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await solveRound(page);
  await page.getByRole('link', { name: 'Tapestry' }).click();
  await expect(cloth(page)).toHaveAccessibleName(/^2 rows woven\./);
});

test('reduced motion turns off the weaving animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('#/loom');
  await solveRound(page);
  await page.getByRole('link', { name: 'Tapestry' }).click();
  const row = page.locator('.tapestry .row').first();
  await expect(row).toBeVisible();
  await expect(row).toHaveCSS('animation-name', 'none');
});

test('with motion allowed a new row animates in', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('#/loom');
  await solveRound(page);
  await page.getByRole('link', { name: 'Tapestry' }).click();
  await expect(page.locator('.tapestry .row').first()).not.toHaveCSS('animation-name', 'none');
});
