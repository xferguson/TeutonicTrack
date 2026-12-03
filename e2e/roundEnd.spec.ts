import { expect, test, type Page } from '@playwright/test';
import { solveRound } from './loom';
import { openOnThread, withOpeningWhy } from './roundEndSetup';
import { fakeSpeech } from './support/speech';

test.use({ serviceWorkers: 'block' });

const knot = (page: Page) => page.getByRole('img', { name: 'Woven knot' });
const next = (page: Page) => page.getByRole('button', { name: 'Next ▸' });
const whyChip = (page: Page) => page.getByRole('button', { name: 'Why?' });
const spoken = (page: Page) => page.evaluate(() => window.__spoken);

async function soundOn(page: Page) {
  await page.goto('#/settings');
  await page.getByLabel('Speak words as they are placed').check();
  await page.goto('#/loom');
}

test('finishing a round shows the knot and Next, but no Why chip for a thread without notes', async ({ page }) => {
  await page.goto('#/loom');
  await expect(knot(page)).toHaveCount(0);
  await expect(next(page)).toHaveCount(0);
  await solveRound(page);
  await expect(knot(page)).toBeVisible();
  await expect(next(page)).toBeVisible();
  await expect(whyChip(page)).toHaveCount(0);
});

test('the Why chip opens and closes a note from the thread', async ({ page }) => {
  const tagged = await withOpeningWhy(page, 'Old little word, bound to everything.');
  await page.goto('#/loom');
  await tagged.assertApplied();
  await solveRound(page);
  const chip = whyChip(page);
  await expect(chip).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Old little word, bound to everything.')).toBeHidden();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Old little word, bound to everything.')).toBeVisible();
  await chip.click();
  await expect(chip).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Old little word, bound to everything.')).toBeHidden();
});

test('tagged rules show their catalogue note', async ({ page }) => {
  // "water" is tagged t-ss in the shipped sample, so no bundle rewrite is needed
  await openOnThread(page, 'water');
  await solveRound(page);
  await whyChip(page).click();
  await expect(page.getByText('English t ↔ German ss/ß/s')).toBeVisible();
  await expect(page.getByText(/German t melted into a hiss/)).toBeVisible();
});

test('rules for languages outside the round give no Why chip', async ({ page }) => {
  // "with" is tagged only in Swedish, Norwegian, Danish and Icelandic; the default corners are German and Dutch
  await openOnThread(page, 'with');
  await solveRound(page);
  await expect(knot(page)).toBeVisible();
  await expect(whyChip(page)).toHaveCount(0);
});

test('Next closes the note and starts a fresh round', async ({ page }) => {
  const tagged = await withOpeningWhy(page, 'Old little word.');
  await page.goto('#/loom');
  await tagged.assertApplied();
  await solveRound(page);
  await whyChip(page).click();
  await next(page).click();
  await expect(knot(page)).toHaveCount(0);
  await expect(page.getByText('Old little word.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'German corner, empty' })).toBeVisible();
});

test('speaks the whole set in corner order when sound is on', async ({ page }) => {
  await fakeSpeech(page, ['en-GB', 'de-DE', 'nl-NL']);
  await soundOn(page);
  const thread = await solveRound(page);
  const { en, de, nl } = thread.forms;
  await expect.poll(async () => (await spoken(page)).slice(-3)).toEqual([en, de, nl]);
});

test('says so, and speaks the rest, when a language has no voice', async ({ page }) => {
  await fakeSpeech(page, ['en-GB', 'nl-NL']);
  await soundOn(page);
  const thread = await solveRound(page);
  await expect(page.getByText('No voice for German on this device.')).toBeVisible();
  await expect.poll(async () => (await spoken(page)).slice(-2)).toEqual([thread.forms.en, thread.forms.nl]);
});

test('is silent, with no notice, when sound is off', async ({ page }) => {
  await fakeSpeech(page, ['en-GB']);
  await page.goto('#/loom');
  await solveRound(page);
  await expect(page.getByText(/No voice for/)).toHaveCount(0);
  expect(await spoken(page)).toEqual([]);
});

test('pressing Next skips the rest of the speaking', async ({ page }) => {
  await fakeSpeech(page, ['en-GB', 'de-DE', 'nl-NL'], { slow: true });
  await soundOn(page);
  await solveRound(page);
  await expect.poll(async () => (await spoken(page)).length).toBeGreaterThanOrEqual(3);
  await next(page).click();
  const before = (await spoken(page)).length;
  await page.waitForTimeout(300);
  expect((await spoken(page)).length).toBe(before);
});

test('threads draw in at the round end, unless motion is reduced', async ({ page }) => {
  const animation = () => page.locator('.thread').first().evaluate((el) => getComputedStyle(el).animationName);
  await page.goto('#/loom');
  await solveRound(page);
  expect(await animation()).not.toBe('none');

  const calm = await page.context().newPage();
  await calm.emulateMedia({ reducedMotion: 'reduce' });
  await calm.goto('#/loom');
  await solveRound(calm);
  expect(await calm.locator('.thread').first().evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
});
