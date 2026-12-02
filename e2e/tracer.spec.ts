import { expect, test } from '@playwright/test';
import { currentClue, currentThread, loomStatus, placeWord, solveRound } from './loom';
import { storedSetting } from './support/idb';

test('plays one Loom round by tap-tap', async ({ page }) => {
  await page.goto('#/loom');
  const thread = await currentThread(page);
  const { de, nl } = thread.forms;
  // the default languages are German and Dutch; the opening thread must tell them apart
  expect(de, 'opening thread needs distinct German and Dutch forms').not.toBe(nl);

  // wrong corner first: tile stays, feedback shown
  await page.getByRole('button', { name: nl!, exact: true }).click();
  await page.getByRole('button', { name: 'German corner, empty' }).click();
  await expect(loomStatus(page)).toContainText('Not German');

  await placeWord(page, nl!, 'nl');
  await placeWord(page, de!, 'de');

  await expect(loomStatus(page)).toHaveText(`Woven: ${thread.gloss}.`);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(page.getByRole('button', { name: 'German corner, empty' })).toBeVisible();
  await expect(loomStatus(page)).toHaveText('Tap a word, then tap its language.');
});

test('two consecutive rounds show two different words', async ({ page }) => {
  await page.goto('#/loom');
  const first = await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  const second = await solveRound(page);
  expect(second.forms.en).not.toBe(first.forms.en);
  expect(second.id).not.toBe(first.id);
});

test('keeps its place after a language change and a reload', async ({ page }) => {
  await page.goto('#/loom');
  const first = await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  const second = await currentClue(page);
  expect(second).not.toBe(first.forms.en);

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByRole('checkbox', { name: 'Swedish', exact: true }).check();
  await expect.poll(async () => ((await storedSetting(page, 'activeLangs')) as string[] | undefined)?.length).toBe(3);
  await page.getByRole('link', { name: 'Loom' }).click();
  await expect(page.getByRole('button', { name: 'Swedish corner, empty' })).toBeVisible();
  expect(await currentClue(page)).toBe(second);

  await expect.poll(() => storedSetting(page, 'loomThread')).not.toBeUndefined();
  await page.reload();
  expect(await currentClue(page)).toBe(second);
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
  const clue = await currentClue(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  expect(await currentClue(page)).toBe(clue);
});
