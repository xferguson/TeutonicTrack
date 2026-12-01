import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { fakeSpeech } from './support/speech';

interface Pair {
  id: string;
  lang: string;
  english: { form: string; meaning: string };
  foreign: { form: string; meaning: string };
  ancestor: string;
  choices: string[];
  history: string;
}
const data = JSON.parse(readFileSync(new URL('../data/drift/drift.json', import.meta.url), 'utf8')) as { pairs: Pair[] };

const question = (page: Page) => page.getByRole('heading', { level: 3, name: /^What does .+ mean today\?$/ });

/** The pair on screen, found from the form named in the question. */
async function shown(page: Page): Promise<Pair> {
  const text = (await question(page).textContent()) ?? '';
  const form = /^What does (.+) mean today\?$/.exec(text)![1];
  const found = data.pairs.find((p) => p.foreign.form === form);
  if (!found) throw new Error(`no pair for ${form}`);
  return found;
}

const choice = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const reveal = (page: Page) => page.getByRole('status').filter({ hasText: 'Shared ancestor' });

/** Read the stored progress straight from IndexedDB, so a test can wait for a save before reloading. */
function storedProgress(page: Page): Promise<Record<string, { seen: number; correct: number }> | undefined> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction('drift').objectStore('drift').get('pairs');
          req.onsuccess = () => {
            resolve(req.result);
            db.close();
          };
          req.onerror = () => reject(req.error);
        };
      }),
  );
}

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
  const a = (await english.boundingBox())!;
  const b = (await foreign.boundingBox())!;
  expect(Math.abs(a.y - b.y)).toBeLessThan(a.height); // same row
  for (const c of pair.choices) await expect(choice(page, c)).toBeVisible();
  await expect(page.getByText(/not been checked by a person/)).toBeVisible();
  await expect(reveal(page)).toHaveCount(0);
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

test('the screen is a list of modes, with the meaning round selected', async ({ page }) => {
  await page.goto('#/drift');
  const modes = page.getByRole('group', { name: 'Modes' });
  await expect(modes.getByRole('button')).toHaveCount(1);
  await expect(modes.getByRole('button', { name: 'What does it mean?' })).toHaveAttribute('aria-pressed', 'true');
});
