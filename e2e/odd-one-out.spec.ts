import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { readStore, seedStore } from './support/idb';
import { fakeSpeech } from './support/speech';

interface OddSet {
  id: string;
  gloss: string;
  items: { lang: string; form: string; gender?: string }[];
  odd: string;
  reason: string;
}
const data = JSON.parse(readFileSync(new URL('../data/drift/drift.json', import.meta.url), 'utf8')) as { oddSets: OddSet[] };

const modes = (page: Page) => page.getByRole('group', { name: 'Game' });
const oddMode = (page: Page) => modes(page).getByRole('button', { name: /^Odd one out/ });
const question = (page: Page) => page.getByRole('heading', { level: 3, name: /^Which of these words for .+ is the odd one out\?$/ });
const reveal = (page: Page) => page.getByRole('status').filter({ hasText: 'odd one out' });

/** The set on screen, found from the gloss named in the question. */
async function shown(page: Page): Promise<OddSet> {
  const text = (await question(page).textContent()) ?? '';
  const gloss = /^Which of these words for “(.+)” is the odd one out\?$/.exec(text)![1];
  const found = data.oddSets.find((s) => s.gloss === gloss);
  if (!found) throw new Error(`no set for ${gloss}`);
  return found;
}
const oddForm = (s: OddSet) => s.items.find((i) => i.lang === s.odd)!.form;
const choices = (page: Page) => page.getByRole('group', { name: /odd one out/ });
/** A form by its text; a few sets repeat a spelling across languages, so use `.first()`. */
const form = (page: Page, name: string) => choices(page).getByRole('button', { name: new RegExp(`^${name}, `) }).first();
const byLang = (page: Page, lang: string) => choices(page).locator(`button[lang="${lang}"]`);

/** Pretend `n` different pairs were answered correctly, then reload so the screen reads them. */
async function seedPairs(page: Page, n: number) {
  await page.goto('#/drift');
  await expect(modes(page)).toBeVisible();
  await expect(page.getByText('Loading…')).toHaveCount(0);
  const progress = Object.fromEntries(Array.from({ length: n }, (_, i) => [`seed-${i}`, { seen: 1, correct: 1 }]));
  await seedStore(page, 'drift', 'pairs', progress);
  await page.reload();
  await expect(modes(page)).toBeVisible();
}

async function open(page: Page, n = 5) {
  await seedPairs(page, n);
  await oddMode(page).tap();
  await expect(question(page)).toBeVisible();
}

const stored = (page: Page, key: string) =>
  readStore<Record<string, { seen: number; correct: number }>>(page, 'drift', key);

test('before five pairs are right it is shown locked, with the reason, and cannot be chosen', async ({ page }) => {
  await seedPairs(page, 4);
  await expect(page.getByText(/Odd one out opens after you answer 5 pairs correctly/)).toContainText('4 so far');
  await expect(oddMode(page)).toBeDisabled();
  await expect(oddMode(page)).toHaveAccessibleDescription(/opens after you answer 5 pairs correctly/);
  await expect(modes(page).getByRole('button', { name: 'What does it mean?' })).toHaveAttribute('aria-pressed', 'true');
});

test('at five right pairs the mode is offered', async ({ page }) => {
  await seedPairs(page, 5);
  await expect(page.getByText(/Odd one out opens after/)).toHaveCount(0);
  await expect(oddMode(page)).toBeEnabled();
  await expect(modes(page).getByRole('button', { name: 'What does it mean?' })).toHaveAttribute('aria-pressed', 'true');
});

test('solving a set reveals why it is odd and names the root', async ({ page }) => {
  await open(page);
  const set = await shown(page);
  expect(set.items.length).toBe(4);
  for (const item of set.items) await expect(form(page, item.form)).toBeVisible();
  await expect(page.getByText(/not been checked by a person/)).toBeVisible();
  await expect(reveal(page)).toHaveCount(0);

  await form(page, oddForm(set)).tap();
  await expect(reveal(page)).toContainText('Correct');
  await expect(reveal(page)).toContainText(set.reason);
  await expect(form(page, oddForm(set))).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => stored(page, 'oddOneOut')).toEqual({ [set.id]: { seen: 1, correct: 1 } });
  // the pairs data is untouched
  expect(Object.keys((await stored(page, 'pairs')) ?? {})).toEqual(Array.from({ length: 5 }, (_, i) => `seed-${i}`));

  await page.getByRole('button', { name: 'Next set' }).tap();
  await expect(reveal(page)).toHaveCount(0);
  expect((await shown(page)).id).not.toBe(set.id);
});

test('a wrong pick says which one was odd', async ({ page }) => {
  await open(page);
  const set = await shown(page);
  const wrong = set.items.find((i) => i.lang !== set.odd)!;
  await byLang(page, wrong.lang).tap();
  await expect(reveal(page)).toContainText('Not quite');
  await expect(reveal(page)).toContainText(`${oddForm(set)} is the odd one out`);
  await expect(reveal(page)).toContainText(set.reason);
  await expect(byLang(page, wrong.lang)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => stored(page, 'oddOneOut')).toEqual({ [set.id]: { seen: 1, correct: 0 } });
});

test('answering twice in one round counts once', async ({ page }) => {
  await open(page);
  const set = await shown(page);
  const wrong = set.items.find((i) => i.lang !== set.odd)!;
  await byLang(page, wrong.lang).tap();
  await byLang(page, set.odd).click({ force: true });
  await expect(reveal(page)).toContainText('Not quite');
  await expect.poll(() => stored(page, 'oddOneOut')).toEqual({ [set.id]: { seen: 1, correct: 0 } });
});

test('progress is kept after a reload, and unseen sets come first', async ({ page }) => {
  await open(page);
  const first = await shown(page);
  await form(page, oddForm(first)).tap();
  await expect.poll(() => stored(page, 'oddOneOut')).toEqual({ [first.id]: { seen: 1, correct: 1 } });
  await page.reload();
  await oddMode(page).tap();
  await expect(question(page)).toBeVisible();
  expect((await shown(page)).id).not.toBe(first.id);
});

test('the four forms come in different orders over many rounds', async ({ page }) => {
  await open(page);
  const seen = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const langs = await choices(page).getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('lang')));
    seen.add(langs.join('|'));
    await choices(page).getByRole('button').first().tap();
    await page.getByRole('button', { name: 'Next set' }).tap();
  }
  expect(seen.size).toBeGreaterThan(1);
});

test('the forms are shuffled from the data order by the random source', async ({ page }) => {
  await page.addInitScript(() => {
    Math.random = () => 0; // Fisher-Yates then rotates the list one place left
  });
  await open(page);
  const set = await shown(page);
  const langs = await choices(page).getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('lang')));
  const data = set.items.map((i) => i.lang);
  expect(langs).toEqual([...data.slice(1), data[0]]);
});

test('works by keyboard alone', async ({ page }) => {
  await open(page);
  const set = await shown(page);
  await form(page, oddForm(set)).focus();
  await page.keyboard.press('Enter');
  await expect(reveal(page)).toContainText('Correct');
  await page.getByRole('button', { name: 'Next set' }).focus();
  await page.keyboard.press('Enter');
  await expect(reveal(page)).toHaveCount(0);
});

test('every option has its own accessible name, with its language', async ({ page }) => {
  await open(page);
  const set = await shown(page);
  const names = await choices(page).getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
  expect(new Set(names).size).toBe(4);
  for (const item of set.items) await expect(byLang(page, item.lang)).toHaveAccessibleName(new RegExp(`^${item.form}, `));
});

test('each form carries its language, for screen readers and styling, and shows its name', async ({ page }) => {
  await open(page);
  const set = await shown(page);
  const names: Record<string, string> = { en: 'English', de: 'German', nl: 'Dutch', af: 'Afrikaans', sv: 'Swedish', nb: 'Norwegian Bokmål', da: 'Danish', is: 'Icelandic' };
  for (const item of set.items) {
    await expect(byLang(page, item.lang).locator('.drift-form')).toHaveText(item.form);
    await expect(byLang(page, item.lang).locator('.word-lang')).toHaveText(names[item.lang]);
    await expect(byLang(page, item.lang)).toHaveClass(new RegExp(`lang-${item.lang}`));
  }
});

test('a noun is tinted by its gender, with its mark, and the key explains the colours', async ({ page }) => {
  await open(page);
  let set = await shown(page);
  for (let i = 0; i < 30 && !set.items.some((it) => it.gender); i++) {
    await form(page, oddForm(set)).tap();
    await page.getByRole('button', { name: 'Next set' }).tap();
    set = await shown(page);
  }
  const item = set.items.find((it) => it.gender)!;
  expect(item, 'a set with a gendered noun').toBeDefined();
  await expect(byLang(page, item.lang)).toHaveClass(/gendered/);
  await expect(byLang(page, item.lang).locator('.gender-mark')).toHaveText(item.gender!);
  await expect(page.locator('.gender-legend')).toBeVisible();
});

test('the answer comes into view with the next button focused', async ({ page }) => {
  await open(page);
  const set = await shown(page);
  await form(page, oddForm(set)).tap();
  await expect(reveal(page)).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Next set' })).toBeFocused();
});

test('with sound on, all four forms are spoken', async ({ page }) => {
  await fakeSpeech(page, ['de-DE', 'nl-NL', 'en-GB', 'sv-SE', 'da-DK', 'is-IS']);
  await page.goto('#/settings');
  await page.getByRole('checkbox', { name: /Speak words/ }).check();
  await seedPairs(page, 5);
  await oddMode(page).tap();
  const set = await shown(page);
  await page.getByRole('button', { name: 'Hear the four words' }).tap();
  await expect
    .poll(() => page.evaluate(() => window.__spoken))
    .toEqual(expect.arrayContaining(set.items.map((i) => i.form)));
});

test('with sound off there is no hear button and nothing is spoken', async ({ page }) => {
  await fakeSpeech(page, ['de-DE', 'nl-NL', 'en-GB', 'sv-SE']);
  await open(page);
  await expect(page.getByRole('button', { name: 'Hear the four words' })).toHaveCount(0);
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
});

test('only sets with a form in an active language are played', async ({ page }) => {
  await page.goto('#/settings');
  await page.getByRole('checkbox', { name: 'Icelandic', exact: true }).check();
  await page.getByRole('checkbox', { name: 'German', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Dutch', exact: true }).uncheck();
  await seedPairs(page, 5);
  await oddMode(page).tap();
  await expect(question(page)).toBeVisible();
  expect((await shown(page)).id).toBe('eat-borda'); // the only set with an Icelandic form
  await form(page, 'borða').tap();
});

test('with no sets in the active languages it says which to turn on', async ({ page }) => {
  await page.goto('#/settings');
  await page.getByRole('checkbox', { name: 'Afrikaans', exact: true }).check();
  await page.getByRole('checkbox', { name: 'German', exact: true }).uncheck();
  await page.getByRole('checkbox', { name: 'Dutch', exact: true }).uncheck();
  await seedPairs(page, 5);
  await oddMode(page).tap();
  await expect(page.getByText(/No sets in the languages you have turned on/)).toContainText('German');
  await expect(question(page)).toHaveCount(0);
});
