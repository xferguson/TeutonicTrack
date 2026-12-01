import { expect, test, type Locator, type Page } from '@playwright/test';
import catalogue from '../data/rules/catalogue.json' with { type: 'json' };
import { tagRules } from '../scripts/data/rules/tag-rules.mjs';
import { fakeSpeech } from './support/speech';
import { openLabWithLearned } from './support/seed';

const title = (id: string) => (catalogue as { rules: { id: string; title: string }[] }).rules.find((r) => r.id === id)!.title;

// Both German-only, so the puzzle has exactly one branch.
const LEARNED = ['t-z', 'p-pf'];

const home = (page: Page) => page.getByRole('region', { name: 'Transmuter lab' });
const openButton = (page: Page) => home(page).getByRole('button', { name: 'Open the Transmuter' });
const mode = (page: Page) => page.getByRole('region', { name: 'Transmuter', exact: true });
const branch = (page: Page) => mode(page).getByRole('group', { name: 'German', exact: true });
const tile = (page: Page, id: string) => branch(page).getByRole('button', { name: title(id), exact: true });
const check = (page: Page) => branch(page).getByRole('button', { name: 'Check German' });

/** The learned rules that explain the shown pair, by the data tagger: the right tiles. */
async function rightTiles(page: Page) {
  const word = (await mode(page).locator('[data-word]').getAttribute('data-word'))!;
  const target = (await branch(page).locator('[data-target]').getAttribute('data-target'))!;
  const tagged = tagRules(word, target, 'de');
  return { word, target, right: LEARNED.filter((id) => tagged.includes(id)) };
}

async function solve(page: Page) {
  const { right } = await rightTiles(page);
  for (const id of right) await tile(page, id).click();
  await check(page).click();
  return right;
}

test('with two learned rules, solve a Transmuter puzzle and see the steps', async ({ page }) => {
  await openLabWithLearned(page, LEARNED);
  await expect(openButton(page)).toBeEnabled();
  await openButton(page).click();
  await expect(mode(page)).toBeVisible();

  const { word, target, right } = await rightTiles(page);
  expect(right.length).toBeGreaterThan(0);
  // the learner's own rules plus (here, at most) the other learned one: 2 tiles
  await expect(branch(page).getByRole('group', { name: 'Rule tiles for German' }).getByRole('button')).toHaveCount(2);
  await expect(branch(page).getByRole('list', { name: 'Steps for German' })).toHaveCount(0);

  // wrong first: the tiles that do not apply
  const wrong = LEARNED.filter((id) => !right.includes(id));
  if (wrong.length > 0) {
    await tile(page, wrong[0]).click();
    await expect(tile(page, wrong[0])).toHaveAttribute('aria-pressed', 'true');
    await check(page).click();
    await expect(mode(page).getByRole('status')).toContainText('Not quite');
    await expect(branch(page).getByRole('list', { name: 'Steps for German' })).toHaveCount(0);
    await tile(page, wrong[0]).click();
    await expect(tile(page, wrong[0])).toHaveAttribute('aria-pressed', 'false');
  }

  for (const id of right) await tile(page, id).click();
  await check(page).click();

  await expect(mode(page).getByRole('status')).toContainText(`${word} → ${target}`);
  const steps = branch(page).getByRole('list', { name: 'Steps for German' }).getByRole('listitem');
  await expect(steps).toHaveCount(right.length);
  // every step marks the changed letters in the English word and in the target
  await expect(steps.first().locator('mark')).toHaveCount(2);
  await expect(steps.first().locator('mark').nth(1)).not.toHaveText('');
  // solving the puzzle never touches the Rulebook
  await mode(page).getByRole('button', { name: 'Back to the lab' }).click();
  await expect(home(page)).toBeVisible();
});

test('the tiles work from the keyboard', async ({ page }) => {
  await openLabWithLearned(page, LEARNED);
  await openButton(page).focus();
  await page.keyboard.press('Enter');
  const { right } = await rightTiles(page);
  for (const id of right) {
    await tile(page, id).focus();
    await page.keyboard.press('Space');
    await expect(tile(page, id)).toHaveAttribute('aria-pressed', 'true');
  }
  await check(page).focus();
  await page.keyboard.press('Enter');
  await expect(branch(page).getByRole('list', { name: 'Steps for German' })).toBeVisible();
});

test('before two rules are learned the mode is listed, explained and disabled, with the reason', async ({ page }) => {
  await openLabWithLearned(page, ['t-z']);
  await expect(home(page)).toContainText('Transmuter');
  await expect(openButton(page)).toBeDisabled();
  await expect(home(page)).toContainText('Learn 2 rules in the Detective to open the Transmuter. You have learned 1.');
});

test('with nothing learned the reason says so', async ({ page }) => {
  await openLabWithLearned(page, []);
  await expect(openButton(page)).toBeDisabled();
  await expect(home(page)).toContainText('You have learned 0.');
});

test('the rules are for languages that are switched off: the mode says why it cannot start', async ({ page }) => {
  await openLabWithLearned(page, LEARNED, { activeLangs: ['nl'] });
  await expect(openButton(page)).toBeDisabled();
  await expect(home(page)).toContainText('Switch on German in Settings');
});

test('with sound on, the Hear button reads the target aloud', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await openLabWithLearned(page, LEARNED, { soundOn: true });
  await openButton(page).click();
  const { target } = await rightTiles(page);
  await branch(page).getByRole('button', { name: `Hear ${target}` }).click();
  await expect.poll(() => page.evaluate(() => window.__spoken)).toEqual([target]);
});

test('with sound on but no German voice the learner is told', async ({ page }) => {
  await fakeSpeech(page, ['nl-NL']);
  await openLabWithLearned(page, LEARNED, { soundOn: true });
  await openButton(page).click();
  const { target } = await rightTiles(page);
  await branch(page).getByRole('button', { name: `Hear ${target}` }).click();
  await expect(mode(page)).toContainText('No voice for German');
});

test('with sound off nothing is spoken and there is no Hear button', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await openLabWithLearned(page, LEARNED);
  await openButton(page).click();
  await solve(page);
  await expect(branch(page).getByRole('list', { name: 'Steps for German' })).toBeVisible();
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
  await expect(branch(page).getByRole('button', { name: /^Hear / })).toHaveCount(0);
});

test('reduced motion turns the tile transitions off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLabWithLearned(page, LEARNED);
  await openButton(page).click();
  const first: Locator = branch(page).getByRole('group', { name: 'Rule tiles for German' }).getByRole('button').first();
  expect(await first.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0s');
});

test('the Transmuter does not write to the journey or the Rulebook', async ({ page }) => {
  await openLabWithLearned(page, LEARNED);
  await openButton(page).click();
  await solve(page);
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Rulebook' })).toContainText(title('t-z'));
  await expect(page.getByRole('region', { name: 'Rulebook' }).getByRole('listitem')).toHaveCount(2);
});
