import { expect, test, type Page } from '@playwright/test';
import { storedSetting } from './storage';

const corners = (page: Page) => page.getByRole('button', { name: / corner(:|,)/ });
const langBox = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });

/** Turn on languages in Settings (they start as German and Dutch). */
async function enable(page: Page, names: string[]) {
  await page.goto('#/settings');
  for (const name of names) {
    await langBox(page, name).check();
    await expect(langBox(page, name)).toBeChecked();
  }
  // wait for the save to land, so a reload or a fresh page load sees it
  const checked = await page
    .getByRole('group', { name: 'Languages on the Loom' })
    .getByRole('checkbox', { checked: true })
    .count();
  await expect.poll(async () => ((await storedSetting(page, 'activeLangs')) as string[] | undefined)?.length).toBe(checked);
}

test('toggling languages in Settings changes the corner count', async ({ page }) => {
  await page.goto('#/loom');
  await expect(corners(page)).toHaveCount(3);

  await enable(page, ['Swedish', 'Icelandic']);
  await page.getByRole('link', { name: 'Loom' }).click();
  await expect(corners(page)).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Icelandic corner, empty' })).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await langBox(page, 'German').uncheck();
  await page.getByRole('link', { name: 'Loom' }).click();
  await expect(corners(page)).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'German corner, empty' })).toHaveCount(0);
});

test('keeps at least one language besides English', async ({ page }) => {
  await page.goto('#/settings');
  await langBox(page, 'German').uncheck();
  await expect(langBox(page, 'Dutch')).toBeChecked();
  await expect(langBox(page, 'Dutch')).toBeDisabled();
});

test('plays a full round at N = 8 by tap-tap', async ({ page }) => {
  await enable(page, ['Afrikaans', 'Swedish', 'Norwegian Bokmål', 'Danish', 'Icelandic']);
  await page.getByRole('link', { name: 'Loom' }).click();
  await expect(corners(page)).toHaveCount(8);

  const answers: [string, string][] = [
    ['German', 'Haus'],
    ['Dutch', 'huis'],
    ['Afrikaans', 'huis'],
    ['Swedish', 'hus'],
    ['Norwegian Bokmål', 'hus'],
    ['Danish', 'hus'],
    ['Icelandic', 'hús'],
  ];
  for (const [lang, word] of answers) {
    await page.getByRole('button', { name: word, exact: true }).first().click();
    await page.getByRole('button', { name: `${lang} corner, empty` }).click();
    await expect(page.getByRole('button', { name: `${lang} corner: ${word}` })).toBeVisible();
  }
  await expect(page.getByRole('status')).toHaveText('Woven: house.');
});

test('remembers the active languages across reloads', async ({ page }) => {
  await enable(page, ['Danish']);
  await page.reload();
  await expect(langBox(page, 'Danish')).toBeChecked();
  await page.getByRole('link', { name: 'Loom' }).click();
  await expect(corners(page)).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Danish corner, empty' })).toBeVisible();
});

test('opens the Loom with the stored languages, and a started round is not reset', async ({ page }) => {
  await enable(page, ['Danish']);
  await page.goto('#/loom');
  await page.reload();
  // the very first board already has the stored languages
  await expect(page.getByRole('button', { name: /English corner/ })).toBeVisible();
  expect(await corners(page).count()).toBe(4);
  await page.getByRole('button', { name: 'Haus', exact: true }).click();
  await page.getByRole('button', { name: 'German corner, empty' }).click();
  await page.waitForTimeout(300);
  await expect(page.getByRole('button', { name: 'German corner: Haus' })).toBeVisible();
});

test('corners stay on screen and apart on a 360 px phone at every N', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const extra = ['Afrikaans', 'Swedish', 'Norwegian Bokmål', 'Danish', 'Icelandic'];
  for (let k = 0; k <= extra.length; k++) {
    if (k > 0) await enable(page, [extra[k - 1]]);
    await page.goto('#/loom');
    await expect(corners(page)).toHaveCount(3 + k);
    const boxes = await corners(page).evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { l: r.left, r: r.right, t: r.top, b: r.bottom };
      }),
    );
    for (const b of boxes) {
      expect(b.l).toBeGreaterThanOrEqual(0);
      expect(b.r).toBeLessThanOrEqual(360);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const [a, c] = [boxes[i], boxes[j]];
        const overlap = a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b;
        expect(overlap, `corners ${i} and ${j} overlap at N = ${3 + k}`).toBe(false);
      }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});
