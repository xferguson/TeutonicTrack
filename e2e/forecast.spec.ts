import { expect, test, type Page } from '@playwright/test';
import catalogue from '../data/rules/catalogue.json' with { type: 'json' };
import type { LangCode } from '../src/contracts/content';
import { allThreads } from './loom';
import { readStore, seedEntries, seedStore, seenCard } from './support/idb';
import { fakeSpeech } from './support/speech';

const RULE = (catalogue as { rules: { id: string; title: string; why: string }[] }).rules.find((r) => r.id === 'th-d')!;

/**
 * The sheet has hundreds of th-d words, so the spec picks one that shows th-d in German, Dutch and Afrikaans,
 * with the same Dutch and Afrikaans spelling, and marks every other th-d word as already met.
 * That leaves the picked word as the one never-seen word.
 */
const TARGET = allThreads.find((t) => ['de', 'nl', 'af'].every((l) => t.rules?.[l as LangCode]?.includes(RULE.id)) && t.forms.nl === t.forms.af)!;
const FORMS = TARGET.forms as Record<string, string>;
const MET_ALREADY: [string, string][] = allThreads
  .filter((t) => t.id !== TARGET.id && Object.values(t.rules ?? {}).some((ids) => ids.includes(RULE.id)))
  .flatMap((t) => ['de', 'nl', 'af'].map((l): [string, string] => [t.id, l]));

interface Setup {
  met?: [string, string][];
  langs?: string[];
  sound?: boolean;
}

/** Open Forecast on the th-d rule with exposure unlocked and the given cards already stored. */
async function openForecast(page: Page, { met = MET_ALREADY, langs, sound = false }: Setup = {}) {
  await page.goto('#/shift-lab');
  await expect(page.getByRole('heading', { level: 2, name: 'Shift Lab' })).toBeVisible();
  await seedStore(page, 'ruleExposure', 'main', { counts: { [RULE.id]: 3 } });
  await seedEntries(page, 'cards', met.map(([id, lang]) => [`${id}:${lang}`, seenCard(id, lang)]));
  if (langs) await seedStore(page, 'settings', 'activeLangs', langs);
  if (sound) await seedStore(page, 'settings', 'soundOn', true);
  await page.reload();
  await page.getByRole('button', { name: `Forecast: ${RULE.title}` }).click();
}

const board = (page: Page) => page.getByRole('region', { name: 'Forecast' });
const group = (page: Page, name: string) => board(page).getByRole('group', { name });
const choice = (page: Page, lang: string, form: string) => board(page).getByRole('button', { name: `${lang}: ${form}`, exact: true });
const status = (page: Page) => board(page).getByRole('status');

/** A choice of the language that is not the answer. */
async function aWrongOne(page: Page, lang: string, answer: string) {
  await expect(group(page, lang).getByRole('button')).toHaveCount(4);
  const names = await group(page, lang).getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')!));
  return names.find((n) => n !== `${lang}: ${answer}`)!;
}

test('answer a round with one hint and see the results recorded', async ({ page }) => {
  await openForecast(page);
  await expect(board(page)).toHaveAttribute('data-thread', TARGET.id);
  await expect(board(page)).toContainText(TARGET.forms.en);
  await expect(board(page)).not.toContainText(RULE.title); // the rule is not named before a hint
  for (const lang of ['German', 'Dutch']) await expect(group(page, lang).getByRole('button')).toHaveCount(4);

  // German on the first try, then the hint, then Dutch
  await choice(page, 'German', FORMS.de).click();
  await expect(status(page)).toContainText(`German: ${FORMS.de}, first try`);
  await page.getByRole('button', { name: 'Hint' }).click();
  await expect(board(page).getByRole('note')).toContainText(RULE.title);
  expect(await board(page).locator('mark').count()).toBeGreaterThan(0);
  await choice(page, 'Dutch', FORMS.nl).click();
  await expect(status(page)).toContainText(`Dutch: ${FORMS.nl}, after a hint`);
  await expect(status(page)).toContainText('All matched');
  await expect(board(page)).toContainText(RULE.why);

  // the scheduler got a Good for German and a Hard for Dutch: the Hard card is the weaker memory
  await expect
    .poll(async () => {
      const de = await readStore<{ stability: number; reps: number }>(page, 'cards', `${TARGET.id}:de`);
      const nl = await readStore<{ stability: number; reps: number }>(page, 'cards', `${TARGET.id}:nl`);
      return de && nl && de.reps === 1 && nl.reps === 1 ? de.stability > nl.stability : null;
    })
    .toBe(true);

  await board(page).getByRole('button', { name: 'Back to the lab' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Shift Lab' })).toBeVisible();
});

test('a wrong answer is kept, rated Again, and the right one is then rated Hard', async ({ page }) => {
  await openForecast(page);
  const wrong = await aWrongOne(page, 'German', FORMS.de);
  await board(page).getByRole('button', { name: wrong, exact: true }).click();
  await expect(status(page)).toContainText('Not quite');
  await expect(board(page).getByRole('button', { name: wrong, exact: true })).toBeDisabled();
  await expect.poll(async () => (await readStore<{ reps: number }>(page, 'cards', `${TARGET.id}:de`))?.reps).toBe(1);

  await choice(page, 'German', FORMS.de).click();
  await expect(status(page)).toContainText(`German: ${FORMS.de}, after a miss`);
  await expect.poll(async () => (await readStore<{ reps: number }>(page, 'cards', `${TARGET.id}:de`))?.reps).toBe(2);
  // Dutch is still open: the round is not over
  await expect(status(page)).not.toContainText('All matched');
});

test('with every word already met, it says why and how to open more', async ({ page }) => {
  await openForecast(page, { met: [...MET_ALREADY, [TARGET.id, 'de'], [TARGET.id, 'nl']] });
  await expect(board(page)).toContainText('already met');
  await expect(board(page)).toContainText('Loom');
  await expect(board(page).getByRole('button', { name: 'Hint' })).toHaveCount(0);
  await board(page).getByRole('button', { name: 'Back to the lab' }).click();
  await expect(page.getByRole('button', { name: `Forecast: ${RULE.title}` })).toBeVisible();
});

test('every choice has a distinct name that includes its language', async ({ page }) => {
  // Dutch and Afrikaans both spell the word alike
  await openForecast(page, { langs: ['de', 'nl', 'af'] });
  expect(FORMS.nl).toBe(FORMS.af);
  await expect(group(page, 'Dutch').getByRole('button')).toHaveCount(4);
  await expect(group(page, 'Afrikaans').getByRole('button')).toHaveCount(4);
  const names = await board(page).getByRole('group').getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(names).toHaveLength(12);
  expect(new Set(names).size).toBe(12);
  await expect(choice(page, 'Dutch', FORMS.nl)).toBeVisible();
  await expect(choice(page, 'Afrikaans', FORMS.af)).toBeVisible();
});

test('choices can be answered from the keyboard', async ({ page }) => {
  await openForecast(page);
  await choice(page, 'German', FORMS.de).focus();
  await page.keyboard.press('Enter');
  await expect(status(page)).toContainText(`German: ${FORMS.de}, first try`);
});

test('with sound on a right answer is read aloud; a missing voice is reported', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await openForecast(page, { sound: true });
  await choice(page, 'German', FORMS.de).click();
  await expect.poll(() => page.evaluate(() => window.__spoken)).toEqual([FORMS.de]);
  await choice(page, 'Dutch', FORMS.nl).click();
  await expect(board(page)).toContainText('No voice for Dutch');
});

test('with sound off nothing is spoken', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await openForecast(page);
  await choice(page, 'German', FORMS.de).click();
  await expect(status(page)).toContainText('first try');
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
});

test('reduced motion turns the choice transitions off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openForecast(page);
  const d = await board(page).getByRole('group').first().getByRole('button').first().evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(d).toBe('0s');
});

test('Forecast works offline on a phone without sideways scrolling', async ({ page, context }) => {
  await page.goto('#/loom');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await openForecast(page, { langs: ['de', 'nl', 'af'] });
  await expect(board(page)).toBeVisible();
  await page.getByRole('button', { name: 'Hint' }).click();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
