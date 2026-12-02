import { expect, test, type Page } from '@playwright/test';
import { currentClue, currentThread, solveRound } from './loom';
import { storedSetting } from './support/idb';
import { seedStrongCards } from './support/strongCards';

// the sample threads carry no gender, so give every bundled thread one: German feminine, Dutch common
test.use({ serviceWorkers: 'block' });

const THREAD_START = /id:`[a-z-]+`,tier:`(?:function|core)`,/g;

async function withGenders(page: Page) {
  let applied = 0;
  await page.route('**/assets/*.js', async (route) => {
    const res = await route.fetch();
    const source = await res.text();
    const body = source.replace(THREAD_START, (m) => {
      applied++;
      return `${m}gender:{de:\`f\`,nl:\`c\`},`;
    });
    await route.fulfill({ response: res, body });
  });
  return () => expect(applied, 'no bundled thread was given a gender: the bundle format changed').toBeGreaterThan(0);
}

const fray = (page: Page) => page.locator('.fray');
const word = (page: Page) => fray(page).getByRole('group', { name: /word to rebuild$/ });

async function reachFray(page: Page) {
  const assertApplied = await withGenders(page);
  await page.goto('#/loom');
  await currentClue(page);
  await seedStrongCards(page);
  await page.reload();
  await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(fray(page)).toBeVisible();
  assertApplied();
}

test('a frayed noun is tinted by gender with a text mark, a name and a legend', async ({ page }) => {
  await reachFray(page);
  const lang = (await fray(page).getAttribute('data-lang'))!;
  const [mark, name] = lang === 'de' ? ['f', 'feminine'] : ['c', 'common'];
  await expect(word(page)).toHaveClass(/gendered/);
  await expect(fray(page).locator('.gender-mark [aria-hidden]')).toHaveText(mark);
  await expect(word(page)).toHaveAccessibleDescription(name);
  // the existing name is untouched
  await expect(word(page)).toHaveAccessibleName(/word to rebuild$/);
  await expect(page.locator('.gender-legend')).toContainText(name);
});

test('Loom tray tiles are tinted by gender, keep their names, and are described by the gender', async ({ page }) => {
  const assertApplied = await withGenders(page);
  await page.goto('#/loom');
  const thread = await currentThread(page);
  assertApplied();
  const tile = page.getByRole('region', { name: 'The Loom' }).getByRole('button', { name: thread.forms.de!, exact: true }).first();
  await expect(tile).toHaveClass(/gendered/);
  await expect(tile.locator('.gender-mark')).toHaveText('f');
  await expect(tile).toHaveAccessibleDescription('feminine');
  const nl = page.getByRole('region', { name: 'The Loom' }).getByRole('button', { name: thread.forms.nl!, exact: true }).first();
  if (thread.forms.nl !== thread.forms.de) await expect(nl).toHaveAccessibleDescription('common');
});

test('the Settings toggle turns the tint off and keeps the marks, and the choice survives a reload', async ({ page }) => {
  await page.goto('#/settings');
  const toggle = page.getByRole('checkbox', { name: 'Tint nouns by gender' });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  // the UI updates before the write lands; wait for it so the reload reads the saved choice
  await expect.poll(() => storedSetting(page, 'genderTint')).toBe(false);
  await page.reload();
  await expect(page.getByRole('checkbox', { name: 'Tint nouns by gender' })).not.toBeChecked();
  await reachFray(page);
  await expect(word(page)).not.toHaveClass(/gendered/);
  await expect(fray(page).locator('.gender-mark')).toBeVisible();
});

test('nothing is tinted when the data has no gender', async ({ page }) => {
  await page.goto('#/loom');
  await currentClue(page);
  await seedStrongCards(page);
  await page.reload();
  await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(fray(page)).toBeVisible();
  await expect(page.locator('.gendered')).toHaveCount(0);
  await expect(page.locator('.gender-mark')).toHaveCount(0);
});
