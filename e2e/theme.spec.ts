import { expect, test, type Page } from '@playwright/test';
import { PIGMENTS } from '../src/theme/pigments';

const PHONE = { width: 360, height: 780 };

async function hasHorizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} theme at 360x780`, () => {
    test.use({ colorScheme: scheme, viewport: PHONE });

    for (const route of ['#/loom', '#/settings']) {
      test(`${route} does not overflow`, async ({ page }, testInfo) => {
        await page.goto(route);
        await expect(page.getByRole('main')).toBeVisible();
        expect(await hasHorizontalOverflow(page)).toBe(false);
        await testInfo.attach(`${route.slice(2)}-${scheme}`, {
          body: await page.screenshot(),
          contentType: 'image/png',
        });
      });
    }

    test('corner slots show each language colour and code', async ({ page }) => {
      await page.goto('#/loom');
      for (const code of ['de', 'nl'] as const) {
        const corner = page.locator(`.corner[data-lang="${code}"]`);
        await expect(corner.locator('.code')).toHaveText(code.toUpperCase());
        const ink = await corner.evaluate((el) => getComputedStyle(el).getPropertyValue('--lang').trim());
        expect(ink.toLowerCase()).toBe(PIGMENTS[code][scheme]);
        const border = await corner.evaluate((el) => getComputedStyle(el).borderTopColor);
        const probe = await page.evaluate((c) => {
          const d = document.createElement('div');
          d.style.color = c;
          document.body.append(d);
          const rgb = getComputedStyle(d).color;
          d.remove();
          return rgb;
        }, PIGMENTS[code][scheme]);
        expect(border).toBe(probe);
      }
    });
  });
}

test('EB Garamond loads from the cache when offline', async ({ page, context }) => {
  await page.goto('#/loom');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // precaching finishes after activation; wait until the font file is in a cache
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const keys = await caches.keys();
        for (const k of keys) {
          const reqs = await (await caches.open(k)).keys();
          if (reqs.some((r) => r.url.includes('eb-garamond-latin-400-normal'))) return true;
        }
        return false;
      }),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  const state = await page.evaluate(async () => {
    await document.fonts.load('16px "EB Garamond"', 'þðæøåäöüßĳ');
    return {
      loaded: [...document.fonts].some((f) => f.family.includes('EB Garamond') && f.status === 'loaded'),
      applied: getComputedStyle(document.body).fontFamily.includes('EB Garamond'),
    };
  });
  expect(state).toEqual({ loaded: true, applied: true });
});
