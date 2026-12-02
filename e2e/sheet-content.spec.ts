import { expect, test, type Page } from '@playwright/test';
import { solveRound, threadsOfFile } from './loom';

const node = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${title},`) });

const FIRST = 'Little words: manner, quantity, yes and no 1';

test('the Journey serves the sheet: finishing the first little-words node unlocks themed core nodes', async ({ page }) => {
  await page.goto('#/journey');
  await expect(node(page, FIRST)).toHaveText(/unlocked/);
  await expect(node(page, 'Verbs 1')).toHaveText(/\blocked\b/);
  await expect(node(page, 'Verbs 1')).toBeDisabled();

  await node(page, FIRST).click();
  await expect(page).toHaveURL(/#\/loom$/);
  await expect(page.getByText(`Playing: ${FIRST}`)).toBeVisible();

  const total = threadsOfFile('function-manner-quantity-yes-and-no-01.json').length;
  for (let i = 0; i < total; i++) {
    await solveRound(page);
    if (i < total - 1) await page.getByRole('button', { name: 'Next ▸' }).click();
  }
  await page.getByRole('link', { name: 'Journey' }).click();

  await expect(node(page, FIRST)).toHaveText(/done/);
  await expect(node(page, 'Verbs 1')).toHaveText(/unlocked/);
  await expect(node(page, 'Verbs 1')).toBeEnabled();
});

test('the sheet content plays offline after one visit', async ({ page, context }) => {
  await page.goto('#/journey');
  await expect(node(page, FIRST)).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(node(page, FIRST)).toBeVisible();
  await node(page, FIRST).click();
  await solveRound(page);
});
