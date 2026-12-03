import { expect, test, type Page } from '@playwright/test';
import type { LangCode, Thread } from '../src/contracts/content';
import { GENDER_INFO } from '../src/lang/genderColours';
import { currentClue, currentThread, solveRound, threadsOfFile } from './loom';
import { seedStore, storedSetting } from './support/idb';
import { seedStrongCards } from './support/strongCards';

// The sheet's nouns carry their genders. The animals node holds only nouns, each with a German and a Dutch gender.
const NOUN_NODE = 'core-animals-01';
const nouns: Thread[] = threadsOfFile(`${NOUN_NODE}.json`);

const loom = (page: Page) => page.getByRole('region', { name: 'The Loom' });
const fray = (page: Page) => page.locator('.fray');
const word = (page: Page) => fray(page).getByRole('group', { name: /word to rebuild$/ });

/** What the learner should be shown for `thread`'s form in `lang`. */
function expected(thread: Thread, lang: LangCode) {
  const g = thread.gender?.[lang];
  if (!g) throw new Error(`${thread.id} has no ${lang} gender; the ${NOUN_NODE} fixture assumption broke`);
  return GENDER_INFO[g];
}

/** Choose the all-noun Journey node, so the Loom plays only nouns. */
async function openNounNode(page: Page) {
  await page.goto('#/loom');
  await currentClue(page);
  await seedStore(page, 'journey', 'chosen', NOUN_NODE);
  await page.reload();
}

/** On the noun node, with strong cards, weave the first (plain) round and go on to a frayed noun. */
async function reachFray(page: Page) {
  await openNounNode(page);
  await seedStrongCards(page);
  await page.reload();
  await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(fray(page)).toBeVisible();
  const lang = (await fray(page).getAttribute('data-lang')) as LangCode;
  const shown = (await fray(page).getAttribute('data-word'))!;
  const thread = nouns.find((t) => t.forms[lang] === shown);
  if (!thread) throw new Error(`the frayed word "${shown}" is not in ${NOUN_NODE}`);
  return expected(thread, lang);
}

test('a frayed noun is tinted by gender with a text mark, a name and a legend', async ({ page }) => {
  const g = await reachFray(page);
  await expect(word(page)).toHaveClass(/gendered/);
  await expect(fray(page).locator('.gender-mark [aria-hidden]')).toHaveText(g.mark);
  await expect(word(page)).toHaveAccessibleDescription(g.name);
  // the existing name is untouched
  await expect(word(page)).toHaveAccessibleName(/word to rebuild$/);
  await expect(page.locator('.gender-legend')).toContainText(g.name);
});

test('Loom tray tiles are tinted by gender, keep their names, and are described by the gender', async ({ page }) => {
  await openNounNode(page);
  const thread = await currentThread(page);
  for (const lang of ['de', 'nl'] as const) {
    const g = expected(thread, lang);
    const tile = loom(page).getByRole('button', { name: thread.forms[lang]!, exact: true }).first();
    await expect(tile).toHaveClass(/gendered/);
    await expect(tile.locator('.gender-mark')).toHaveText(g.mark);
    await expect(tile).toHaveAccessibleDescription(g.name);
    // a key beside the tray says what the colours and letters mean
    await expect(loom(page).locator('.gender-legend')).toContainText(g.name);
  }
});

test('a colour chosen in Settings tints the Loom tiles', async ({ page }) => {
  await page.goto('#/settings');
  for (const name of ['masculine', 'feminine', 'neuter', 'common']) await page.getByLabel(`Colour for ${name}`).fill('#123456');
  await openNounNode(page);
  const thread = await currentThread(page);
  const tile = loom(page).getByRole('button', { name: thread.forms.de!, exact: true }).first();
  await expect(tile).toHaveCSS('border-left-color', 'rgb(18, 52, 86)');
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

test('nothing is tinted when the words have no gender (the opening little words)', async ({ page }) => {
  await page.goto('#/loom');
  const thread = await currentThread(page);
  expect(thread.gender, `the opening thread "${thread.id}" was expected to be an ungendered little word`).toBeUndefined();
  await expect(loom(page).locator('.tile').first()).toBeVisible();
  await expect(page.locator('.gendered')).toHaveCount(0);
  await expect(page.locator('.gender-mark')).toHaveCount(0);
});
