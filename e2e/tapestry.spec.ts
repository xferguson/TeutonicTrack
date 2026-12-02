import { expect, test } from '@playwright/test';
import { solveRound } from './loom';
import { readStore } from './support/idb';

// The Tapestry screen is gone, but finished rounds are still recorded for later features and backups.
const rowCount = (page: import('@playwright/test').Page) =>
  readStore<{ rows?: unknown[] }>(page, 'tapestry', 'main').then((v) => v?.rows?.length);

test('a finished round is still recorded and survives a reload', async ({ page }) => {
  await page.goto('#/loom');
  await solveRound(page);
  await expect.poll(() => rowCount(page)).toBe(1);

  await page.reload();
  await expect.poll(() => rowCount(page)).toBe(1);
});

test('recorded rows grow as more rounds are finished', async ({ page }) => {
  await page.goto('#/loom');
  await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await solveRound(page);
  await expect.poll(() => rowCount(page)).toBe(2);
});
