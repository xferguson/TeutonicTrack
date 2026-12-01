import { expect, test } from '@playwright/test';
import { storedSetting } from './storage';

test('plays one Loom round by tap-tap', async ({ page }) => {
  await page.goto('#/loom');
  await expect(page.getByRole('button', { name: /English corner: house/ })).toBeVisible();

  // wrong corner first: tile stays, feedback shown
  await page.getByRole('button', { name: 'huis' }).click();
  await page.getByRole('button', { name: 'German corner, empty' }).click();
  await expect(page.getByRole('status')).toContainText('Not German');

  await page.getByRole('button', { name: 'huis' }).click();
  await page.getByRole('button', { name: 'Dutch corner, empty' }).click();
  await page.getByRole('button', { name: 'Haus' }).click();
  await page.getByRole('button', { name: 'German corner, empty' }).click();

  await expect(page.getByRole('status')).toHaveText('Woven: house.');
  // Next starts a fresh round, even with a single thread
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(page.getByRole('button', { name: 'German corner, empty' })).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Tap a word, then tap its language.');
});

test('remembers the sound setting across reloads', async ({ page }) => {
  await page.goto('#/settings');
  const toggle = page.getByLabel('Speak words as they are placed');
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await expect.poll(() => storedSetting(page, 'soundOn')).toBe(true);
  await page.reload();
  await expect(page.getByLabel('Speak words as they are placed')).toBeChecked();
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('#/loom');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: /English corner: house/ })).toBeVisible();
});
