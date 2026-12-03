import { expect, test, type Page } from '@playwright/test';
import { GENDER_INFO } from '../src/lang/genderColours';
import { PIGMENTS } from '../src/theme/pigments';
import { storedSetting } from './support/idb';

const key = (page: Page) => page.getByRole('group', { name: 'Gender colours' });
const picker = (page: Page, name: string) => key(page).getByLabel(`Colour for ${name}`);
const swatch = (page: Page, gender: string) => key(page).locator(`.gender-key[data-gender="${gender}"]`);

/** `#rrggbb` as the browser reports a computed colour. */
const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;

test('Settings explains the gender colours: each letter, name, colour and the languages that use it', async ({ page }) => {
  await page.goto('#/settings');
  await expect(key(page)).toBeVisible();
  for (const [gender, info] of Object.entries(GENDER_INFO)) {
    await expect(swatch(page, gender)).toContainText(info.mark);
    await expect(swatch(page, gender)).toContainText(info.name);
    await expect(picker(page, info.name)).toHaveValue(info.light);
  }
  await expect(key(page).locator('[data-gender="m"]').locator('..')).toContainText('German, Icelandic');
  await expect(key(page).locator('[data-gender="c"]').locator('..')).toContainText('Dutch, Swedish');
  // the tint switch lives with the colours it switches
  await expect(key(page).getByRole('checkbox', { name: 'Tint nouns by gender' })).toBeChecked();
});

test('a chosen colour is used, kept after a reload, and can be put back', async ({ page }) => {
  await page.goto('#/settings');
  await picker(page, 'masculine').fill('#123456');
  await expect(swatch(page, 'm')).toHaveCSS('border-left-color', rgb('#123456'));
  await expect.poll(() => storedSetting(page, 'genderColours')).toEqual({ m: '#123456' });

  await page.reload();
  await expect(picker(page, 'masculine')).toHaveValue('#123456');
  await expect(picker(page, 'feminine')).toHaveValue(GENDER_INFO.f.light);

  await key(page).getByRole('button', { name: 'Reset to the default colours' }).tap();
  await expect(picker(page, 'masculine')).toHaveValue(GENDER_INFO.m.light);
  await expect(swatch(page, 'm')).toHaveCSS('border-left-color', rgb(GENDER_INFO.m.light));
  await expect.poll(() => storedSetting(page, 'genderColours')).toEqual({});
});

test('in the dark theme the pickers show the dark inks the tint is drawn in', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('#/settings');
  await expect(picker(page, 'masculine')).toHaveValue(GENDER_INFO.m.dark);
  await expect(swatch(page, 'm')).toHaveCSS('border-left-color', rgb(GENDER_INFO.m.dark));
});

test('the reset button only appears once a colour has been changed', async ({ page }) => {
  await page.goto('#/settings');
  await expect(key(page).getByRole('button', { name: 'Reset to the default colours' })).toHaveCount(0);
});

test('each language in Settings is shown in its own ink, as everywhere else', async ({ page }) => {
  await page.goto('#/settings');
  await expect(page.locator('.languages .code[data-lang="de"]')).toHaveCSS('color', rgb(PIGMENTS.de.light));
  await expect(page.locator('.languages .code[data-lang="nl"]')).toHaveCSS('color', rgb(PIGMENTS.nl.light));
});
