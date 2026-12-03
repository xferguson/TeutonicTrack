import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { GENDER_INFO } from '../src/lang/genderColours';
import { readStore } from './support/idb';
import { fakeSpeech } from './support/speech';

interface Pair {
  id: string;
  lang: string;
  english: { form: string; meaning: string };
  foreign: { form: string; meaning: string; gender?: string };
  ancestor: string;
  choices: string[];
  history: string;
}
const data = JSON.parse(readFileSync(new URL('../data/drift/drift.json', import.meta.url), 'utf8')) as { pairs: Pair[] };

const QUESTION = /^What does the (.+) word (.+) mean today\?$/;
const question = (page: Page) => page.getByRole('heading', { level: 3, name: QUESTION });
const NAMES: Record<string, string> = { en: 'English', de: 'German', nl: 'Dutch', af: 'Afrikaans', sv: 'Swedish', nb: 'Norwegian Bokmål', da: 'Danish', is: 'Icelandic' };
const GENDER_NAMES: Record<string, string> = { m: 'masculine', f: 'feminine', n: 'neuter', c: 'common', pl: 'plural' };

/** The pair on screen, found from the form named in the question. */
async function shown(page: Page): Promise<Pair> {
  const text = (await question(page).textContent()) ?? '';
  const form = QUESTION.exec(text)![2];
  const found = data.pairs.find((p) => p.foreign.form === form);
  if (!found) throw new Error(`no pair for ${form}`);
  return found;
}

const choices = (page: Page) => page.getByRole('group', { name: QUESTION });
const choice = (page: Page, name: string) => choices(page).getByRole('button', { name, exact: true });
/** The tappable word card for one side of the pair. */
const word = (page: Page, lang: string) => page.locator(`.drift-forms .word-card[data-lang="${lang}"] button`);

/** Answer rounds until one shows a foreign noun with a gender (most German pairs are nouns). */
async function reachGenderedPair(page: Page): Promise<Pair> {
  for (let i = 0; i < 20; i++) {
    const pair = await shown(page);
    if (pair.foreign.gender) return pair;
    await choice(page, pair.foreign.meaning).tap();
    await page.getByRole('button', { name: 'Next pair' }).tap();
  }
  throw new Error('no gendered pair came up');
}
const reveal = (page: Page) => page.getByRole('status').filter({ hasText: 'Shared ancestor' });

const storedProgress = (page: Page) =>
  readStore<Record<string, { seen: number; correct: number }>>(page, 'drift', 'pairs');

test('a round shows both forms side by side in their colours and asks what the foreign form means', async ({ page }) => {
  await page.goto('#/drift');
  await expect(question(page)).toBeVisible();
  const pair = await shown(page);
  const english = page.locator('.drift-form[lang="en"]');
  const foreign = page.locator(`.drift-form[lang="${pair.lang}"]`);
  await expect(english).toHaveText(pair.english.form);
  await expect(foreign).toHaveText(pair.foreign.form);
  await expect(english).toHaveClass(/lang-en/);
  await expect(foreign).toHaveClass(new RegExp(`lang-${pair.lang}`));
  // each word says which language it is, so a cognate spelled alike is never ambiguous
  await expect(word(page, 'en')).toContainText('English');
  await expect(word(page, pair.lang)).toContainText(NAMES[pair.lang]);
  await expect(question(page)).toHaveText(`What does the ${NAMES[pair.lang]} word ${pair.foreign.form} mean today?`);
  const a = (await english.boundingBox())!;
  const b = (await foreign.boundingBox())!;
  expect(Math.abs(a.y - b.y)).toBeLessThan(a.height); // same row
  for (const c of pair.choices) await expect(choice(page, c)).toBeVisible();
  await expect(page.getByText(/not been checked by a person/)).toBeVisible();
  await expect(reveal(page)).toHaveCount(0);
});

test('tapping a word tells its language and, for a noun, its gender and colour', async ({ page }) => {
  await page.goto('#/drift');
  const pair = await reachGenderedPair(page);
  const gender = GENDER_NAMES[pair.foreign.gender!];

  await expect(word(page, pair.lang)).toHaveClass(/gendered/);
  // the tint is really drawn: the card's left bar is in the gender's colour
  const ink = GENDER_INFO[pair.foreign.gender as keyof typeof GENDER_INFO].light;
  await expect(word(page, pair.lang)).toHaveCSS('border-left-color', `rgb(${[1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16)).join(', ')})`);
  await expect(word(page, pair.lang)).toHaveAttribute('aria-expanded', 'false');
  await word(page, pair.lang).tap();
  await expect(word(page, pair.lang)).toHaveAttribute('aria-expanded', 'true');
  const info = page.locator('.word-info');
  await expect(info).toContainText(`${NAMES[pair.lang]} noun, ${gender}`);
  await expect(info).toContainText(`${gender} nouns are tinted this colour`);
  await expect(page.locator('.gender-legend')).toContainText(gender);

  await word(page, 'en').tap();
  await expect(info).toHaveCount(1); // one open at a time
  await expect(info).toContainText('English nouns have no grammatical gender');

  // tapping a word is not an answer
  await expect(reveal(page)).toHaveCount(0);
});

test('the choices say which was right and which was picked, and the answer comes into view', async ({ page }) => {
  await page.goto('#/drift');
  const pair = await shown(page);
  const wrong = pair.choices.find((c) => c !== pair.foreign.meaning)!;
  await choice(page, wrong).tap();
  await expect(choice(page, pair.foreign.meaning)).toHaveClass(/\bright\b/);
  await expect(choice(page, pair.foreign.meaning).locator('.verdict')).toHaveText('✓');
  await expect(choice(page, wrong)).toHaveClass(/\bwrong\b/);
  await expect(choice(page, wrong).locator('.verdict')).toHaveText('✗');
  await expect(reveal(page)).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Next pair' })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Next pair' })).toBeFocused();
});

test('a right answer and a wrong one each reveal the history and the ancestor', async ({ page }) => {
  await page.goto('#/drift');
  await expect(question(page)).toBeVisible();

  const first = await shown(page);
  await choice(page, first.foreign.meaning).tap();
  await expect(reveal(page)).toContainText('Correct');
  await expect(reveal(page)).toContainText(first.history);
  await expect(reveal(page)).toContainText(`Shared ancestor: ${first.ancestor}`);
  await expect(choice(page, first.foreign.meaning)).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Next pair' }).tap();
  await expect(reveal(page)).toHaveCount(0);
  const second = await shown(page);
  expect(second.id).not.toBe(first.id);
  const wrong = second.choices.find((c) => c !== second.foreign.meaning)!;
  await choice(page, wrong).tap();
  await expect(reveal(page)).toContainText('Not quite');
  await expect(reveal(page)).toContainText(`${second.foreign.form} means “${second.foreign.meaning}” today`);
  await expect(reveal(page)).toContainText(second.history);
  await expect(reveal(page)).toContainText(`Shared ancestor: ${second.ancestor}`);
  await expect(choice(page, wrong)).toHaveAttribute('aria-pressed', 'true');
  // no timer, no lives: the learner moves on when ready
  await expect(page.getByRole('button', { name: 'Next pair' })).toBeVisible();
});

test('answering twice in one round counts once', async ({ page }) => {
  await page.goto('#/drift');
  const pair = await shown(page);
  const wrong = pair.choices.find((c) => c !== pair.foreign.meaning)!;
  await choice(page, wrong).tap();
  await choice(page, pair.foreign.meaning).click({ force: true });
  await expect(reveal(page)).toContainText('Not quite');
  await expect.poll(() => storedProgress(page)).toEqual({ [pair.id]: { seen: 1, correct: 0 } });
});

test('progress is kept after a reload, and unseen pairs come first', async ({ page }) => {
  await page.goto('#/drift');
  const first = await shown(page);
  await choice(page, first.foreign.meaning).tap();
  await expect.poll(() => storedProgress(page)).toEqual({ [first.id]: { seen: 1, correct: 1 } });

  await page.reload();
  await expect(question(page)).toBeVisible();
  const again = await shown(page);
  expect(again.id).not.toBe(first.id);
  const wrong = again.choices.find((c) => c !== again.foreign.meaning)!;
  await choice(page, wrong).tap();
  await expect
    .poll(() => storedProgress(page))
    .toEqual({ [first.id]: { seen: 1, correct: 1 }, [again.id]: { seen: 1, correct: 0 } });
});

test('works by keyboard alone', async ({ page }) => {
  await page.goto('#/drift');
  const pair = await shown(page);
  await choice(page, pair.foreign.meaning).focus();
  await page.keyboard.press('Enter');
  await expect(reveal(page)).toContainText('Correct');
  await page.getByRole('button', { name: 'Next pair' }).focus();
  await page.keyboard.press('Enter');
  await expect(reveal(page)).toHaveCount(0);
});

test('with sound on, both forms are spoken', async ({ page }) => {
  await fakeSpeech(page, ['de-DE', 'nl-NL', 'en-GB']);
  await page.goto('#/settings');
  await page.getByRole('checkbox', { name: /Speak words/ }).check();
  await page.getByRole('link', { name: 'Drift' }).tap();
  const pair = await shown(page);
  await page.getByRole('button', { name: 'Hear both forms' }).tap();
  await expect
    .poll(() => page.evaluate(() => window.__spoken))
    .toEqual(expect.arrayContaining([pair.foreign.form, pair.english.form]));
});

test('with sound off there is no hear button and nothing is spoken', async ({ page }) => {
  await fakeSpeech(page, ['de-DE', 'nl-NL', 'en-GB']);
  await page.goto('#/drift');
  await expect(question(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hear both forms' })).toHaveCount(0);
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
});

test('with no pairs in the active languages it says which languages to turn on', async ({ page }) => {
  await page.goto('#/settings');
  await page.getByRole('checkbox', { name: 'Afrikaans', exact: true }).check();
  await page.getByRole('checkbox', { name: 'German', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Dutch', exact: true }).uncheck();
  await page.getByRole('link', { name: 'Drift' }).tap();
  await expect(page.getByRole('heading', { level: 2, name: 'Drift' })).toBeVisible();
  await expect(page.getByText(/turn on/i)).toContainText('German');
  await expect(question(page)).toHaveCount(0);
});

test('the screen offers its games by name, says what the chosen one is, and shows a locked one as locked', async ({ page }) => {
  await page.goto('#/drift');
  const modes = page.getByRole('group', { name: 'Game' });
  await expect(modes.getByRole('button')).toHaveCount(2);
  await expect(modes.getByRole('button', { name: 'What does it mean?' })).toHaveAttribute('aria-pressed', 'true');
  await expect(modes.getByRole('button', { name: /Odd one out/ })).toBeDisabled();
  await expect(page.locator('.drift-mode-about')).toContainText('what a cousin word means today');
});
