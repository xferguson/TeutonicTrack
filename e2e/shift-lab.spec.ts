import { expect, test, type Page } from '@playwright/test';
import catalogue from '../data/rules/catalogue.json' with { type: 'json' };
import { fakeSpeech } from './support/speech';

interface Rule {
  id: string;
  title: string;
  why: string;
  examples: { lang: string; en: string; target: string }[];
}
const rules = (catalogue as { rules: Rule[] }).rules;
const rule = (id: string) => rules.find((r) => r.id === id)!;

const TZ = rule('t-z'); // German only: ten/zehn, two/zwei, tongue/Zunge ...
const PPF = rule('p-pf');

/** Put a value straight into one of the app's IndexedDB stores (the database exists once the app has loaded). */
function seed(page: Page, store: string, key: string, value: unknown) {
  return page.evaluate(
    ({ store, key, value }) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction(store, 'readwrite');
          tx.objectStore(store).put(value, key);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    { store, key, value },
  );
}

/** Open the lab with the given exposure counts (and optionally sound on) already stored. */
async function openLab(page: Page, counts: Record<string, number>, soundOn = false) {
  await page.goto('#/shift-lab');
  await expect(page.getByRole('heading', { level: 2, name: 'Shift Lab' })).toBeVisible();
  await seed(page, 'ruleExposure', 'main', { counts });
  if (soundOn) await seed(page, 'settings', 'soundOn', true);
  await page.reload();
}

const detective = (page: Page, r: Rule) => page.getByRole('button', { name: `Detective: ${r.title}` });
const puzzle = (page: Page) => page.getByRole('region', { name: 'Detective' });
const choices = (page: Page) => puzzle(page).getByRole('group', { name: 'Choices' }).getByRole('button');
const status = (page: Page) => puzzle(page).getByRole('status');

/** The English word asked for, and the form that answers it (looked up in the catalogue). */
async function ask(page: Page, r: Rule) {
  const prompt = (await puzzle(page).locator('[data-prompt]').getAttribute('data-prompt'))!;
  const answer = r.examples.find((e) => e.en === prompt)!.target;
  return { prompt, answer };
}

test('the lab shows locked, unlocked and learned rules with what is needed', async ({ page }) => {
  await openLab(page, { [TZ.id]: 3, [PPF.id]: 2 });
  await expect(detective(page, TZ)).toBeVisible();
  const locked = page.getByRole('listitem').filter({ hasText: PPF.title });
  await expect(locked).toContainText('Met 2 of 3');
  await expect(locked.getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 3, name: 'Still locked' })).toBeVisible();
});

test('a rule whose languages are all switched off is listed but not playable, and says why', async ({ page }) => {
  await page.goto('#/shift-lab');
  await expect(page.getByRole('heading', { level: 2, name: 'Shift Lab' })).toBeVisible();
  await seed(page, 'ruleExposure', 'main', { counts: { [TZ.id]: 3 } });
  await seed(page, 'settings', 'activeLangs', ['nl']);
  await page.reload();
  const item = page.getByRole('listitem').filter({ hasText: TZ.title });
  await expect(item).toContainText('Switch on German in Settings to play this rule.');
  await expect(detective(page, TZ)).toHaveCount(0);
});

test('a rule never met shows met 0 of 3', async ({ page }) => {
  await openLab(page, {});
  await expect(page.getByRole('listitem').filter({ hasText: PPF.title })).toContainText('Met 0 of 3');
  await expect(page.getByRole('button', { name: /^Detective:/ })).toHaveCount(0);
});

test('solve a Detective puzzle: a wrong answer keeps the puzzle, the right one moves the rule into the Rulebook', async ({ page }) => {
  await openLab(page, { [TZ.id]: 3 });
  await detective(page, TZ).click();
  await expect(puzzle(page)).toBeVisible();
  // the rule is not named before it is worked out
  await expect(puzzle(page)).not.toContainText(TZ.title);
  const pairs = puzzle(page).getByRole('list', { name: 'Examples' }).getByRole('listitem');
  expect([3, 4]).toContain(await pairs.count());
  const pairsBefore = await pairs.allTextContents();
  await expect(choices(page)).toHaveCount(4);

  const { prompt, answer } = await ask(page, TZ);
  const all = await choices(page).allTextContents();
  expect(all.filter((c) => c === answer)).toHaveLength(1);
  const wrong = all.find((c) => c !== answer)!;

  await choices(page).filter({ hasText: new RegExp(`^${wrong}$`) }).click();
  await expect(status(page)).toContainText('Not quite');
  expect((await ask(page, TZ)).prompt).toBe(prompt);
  expect(await pairs.allTextContents()).toEqual(pairsBefore);
  await expect(page.getByRole('heading', { level: 3, name: 'Rulebook' })).toHaveCount(0);

  await choices(page).filter({ hasText: new RegExp(`^${answer}$`) }).click();
  await expect(status(page)).toContainText(answer);
  await expect(puzzle(page)).toContainText(TZ.why);
  await expect(puzzle(page)).toContainText(TZ.title);

  await puzzle(page).getByRole('button', { name: 'Back to the lab' }).click();
  const book = page.getByRole('region', { name: 'Rulebook' });
  await expect(book).toContainText(TZ.title);
  await expect(book).toContainText(TZ.why);
  await expect(detective(page, TZ)).toHaveCount(0);
});

test('a learned rule stays in the Rulebook after a reload', async ({ page }) => {
  await openLab(page, { [TZ.id]: 3 });
  await detective(page, TZ).click();
  const { answer } = await ask(page, TZ);
  await choices(page).filter({ hasText: new RegExp(`^${answer}$`) }).click();
  await expect.poll(() =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const open = indexedDB.open('teutonictrack');
          open.onsuccess = () => {
            const req = open.result.transaction('rulebook').objectStore('rulebook').get('main');
            req.onsuccess = () => {
              resolve(req.result);
              open.result.close();
            };
          };
        }),
    ),
  ).toEqual({ learned: [TZ.id] });
  await page.reload();
  await expect(page.getByRole('region', { name: 'Rulebook' })).toContainText(TZ.why);
});

test('a wrong answer alone writes nothing to the Rulebook', async ({ page }) => {
  await openLab(page, { [TZ.id]: 3 });
  await detective(page, TZ).click();
  const { answer } = await ask(page, TZ);
  const wrong = (await choices(page).allTextContents()).find((c) => c !== answer)!;
  await choices(page).filter({ hasText: new RegExp(`^${wrong}$`) }).click();
  await expect(status(page)).toContainText('Not quite');
  await page.waitForTimeout(300);
  await page.reload();
  await expect(page.getByRole('region', { name: 'Rulebook' })).toHaveCount(0);
  await expect(detective(page, TZ)).toBeVisible();
});

test('with sound on, tapping a pair reads its form; with sound off it stays silent', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await openLab(page, { [TZ.id]: 3 }, true);
  await detective(page, TZ).click();
  const first = puzzle(page).getByRole('list', { name: 'Examples' }).getByRole('button').first();
  const target = ((await first.textContent())!.split('→')[1] ?? '').trim();
  await first.click();
  await expect.poll(() => page.evaluate(() => window.__spoken)).toEqual([target]);
});

test('with sound off a tapped pair says nothing', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await openLab(page, { [TZ.id]: 3 }, false);
  await detective(page, TZ).click();
  await puzzle(page).getByRole('list', { name: 'Examples' }).getByRole('button').first().click();
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__spoken)).toEqual([]);
});

test('with sound on but no voice the learner is told', async ({ page }) => {
  await fakeSpeech(page, ['nl-NL']);
  await openLab(page, { [TZ.id]: 3 }, true);
  await detective(page, TZ).click();
  await puzzle(page).getByRole('list', { name: 'Examples' }).getByRole('button').first().click();
  await expect(puzzle(page)).toContainText('No voice for German');
});

test('every choice has a name, and the puzzle can be left without answering', async ({ page }) => {
  await openLab(page, { [TZ.id]: 3 });
  await detective(page, TZ).click();
  for (const name of await choices(page).allTextContents()) {
    await expect(puzzle(page).getByRole('button', { name, exact: true })).toBeVisible();
  }
  await puzzle(page).getByRole('button', { name: 'Back to the lab' }).click();
  await expect(detective(page, TZ)).toBeVisible();
});

test('reduced motion turns the choice transitions off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLab(page, { [TZ.id]: 3 });
  await detective(page, TZ).click();
  const d = await choices(page).first().evaluate((el) => getComputedStyle(el).transitionDuration);
  expect(d).toBe('0s');
});

test('the lab works offline on a phone', async ({ page, context }) => {
  await page.goto('#/loom');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.goto('#/shift-lab');
  await page.reload();
  await expect(page.getByRole('heading', { level: 2, name: 'Shift Lab' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
});
