import { expect, test, type Page } from '@playwright/test';
import { fakeSpeech } from './support/speech';

const row = (page: Page, name: string) => page.getByRole('group', { name: 'Languages on the Loom' }).locator('.language-row', { hasText: name });

test('settings shows which languages have a voice, updating when voices load late', async ({ page }) => {
  await fakeSpeech(page, ['de-DE', 'no-NO'], { lateVoices: true });
  await page.goto('#/settings');
  await expect(row(page, 'German')).toContainText('checking voices…');

  await page.evaluate(() => window.__loadVoices!());
  await expect(row(page, 'German')).toContainText('voice available');
  await expect(row(page, 'Norwegian')).toContainText('voice available');
  await expect(row(page, 'Dutch')).toContainText('no voice on this device');
  await expect(row(page, 'Icelandic')).toContainText('no voice on this device');
});

test('the voice status does not change a language checkbox name', async ({ page }) => {
  await fakeSpeech(page, ['de-DE'], { lateVoices: true });
  await page.goto('#/settings');
  const box = page.getByRole('checkbox', { name: 'Icelandic', exact: true });
  await expect(box).toBeVisible();
  await page.evaluate(() => window.__loadVoices!());
  await expect(box).toHaveAccessibleDescription('no voice on this device drafted, not yet checked by a native speaker');
});

test('the first tap unlocks speech with a silent utterance', async ({ page }) => {
  await fakeSpeech(page, ['de-DE'], { lateVoices: true, recordSilent: true });
  await page.goto('#/settings');
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
  await page.getByRole('heading', { name: 'Settings' }).tap();
  await expect
    .poll(() => page.evaluate(() => window.__spoken))
    .toEqual(['']);
});
