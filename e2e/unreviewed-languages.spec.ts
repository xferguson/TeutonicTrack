import { expect, test } from '@playwright/test';

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`unreviewed languages, ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: { width: 360, height: 780 } });

    test('drafted languages carry a described marker; sheet languages do not', async ({ page }) => {
      await page.goto('#/settings');
      for (const [code, name] of [
        ['af', 'Afrikaans'],
        ['nb', 'Norwegian Bokmål'],
        ['is', 'Icelandic'],
      ] as const) {
        const toggle = page.getByRole('checkbox', { name });
        await expect(toggle).toBeVisible();
        const marker = page.locator(`#unreviewed-${code}`);
        await expect(marker).toBeVisible();
        await expect(marker).toContainText('drafted, not yet checked by a native speaker');
        await expect(toggle).toHaveAttribute('aria-describedby', new RegExp(`unreviewed-${code}`));
        await expect(page.getByRole('checkbox', { name })).toHaveCount(1);
      }
      for (const code of ['de', 'nl', 'sv', 'da']) {
        await expect(page.locator(`#unreviewed-${code}`)).toHaveCount(0);
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
      ).toBe(false);
    });
  });
}
