import { expect, test } from '@playwright/test';

const GAMES = [
  { link: 'Shift Lab', hash: '#/shift-lab', heading: 'Shift Lab' },
  { link: 'Drift', hash: '#/drift', heading: 'Drift' },
];

test('the games open from the nav, offline, on a phone', async ({ page, context }) => {
  await page.goto('#/loom');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  for (const { link, hash, heading } of GAMES) {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: link }).click();
    await expect(page).toHaveURL(new RegExp(`${hash}$`));
    await expect(page.getByRole('heading', { level: 2, name: heading })).toBeVisible();
  }
});

test('the game links are reachable by keyboard', async ({ page }) => {
  await page.goto('#/loom');
  const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Drift' });
  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/drift$/);
});

test('existing nav links keep their names', async ({ page }) => {
  await page.goto('#/loom');
  for (const name of ['Loom', 'Journey', 'Settings']) {
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true })).toBeVisible();
  }
});

test('there is no Tapestry tab', async ({ page }) => {
  await page.goto('#/loom');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tapestry' })).toHaveCount(0);
  await page.goto('#/tapestry');
  await expect(page).toHaveURL(/#\/tapestry$/);
  await expect(page.getByRole('heading', { name: 'Tapestry' })).toHaveCount(0);
});

test('the nav fits on one line at 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('#/loom');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const tops = await nav.getByRole('link').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test('an unknown hash still goes to the Loom', async ({ page }) => {
  await page.goto('#/nope');
  await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Loom' })).toHaveAttribute(
    'aria-current',
    'page',
  );
});
