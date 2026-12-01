import { expect, test, type Page } from '@playwright/test';
import threads from '../data/sample/threads.json' with { type: 'json' };
import { currentClue, loomStatus, solveRound } from './loom';
import { drag } from './support/pointer';

const fray = (page: Page) => page.locator('.fray');
const gaps = (page: Page) => fray(page).getByRole('button', { name: /^Missing letter/ });
const letter = (page: Page, l: string) =>
  page.getByRole('group', { name: 'Letters to place' }).getByRole('button', { name: l, exact: true }).first();

/** Give every sample thread strong, not-yet-due cards in German and Dutch (the default languages). */
async function seedStrongCards(page: Page) {
  const due = new Date(Date.now() + 30 * 864e5).toISOString();
  const last = new Date().toISOString();
  const cards = (threads as { id: string }[]).flatMap((t) =>
    ['de', 'nl'].map((lang) => ({
      id: `${t.id}:${lang}`,
      threadId: t.id,
      lang,
      due,
      stability: 40,
      difficulty: 5,
      scheduled_days: 30,
      learning_steps: 0,
      reps: 5,
      lapses: 0,
      state: 2,
      last_review: last,
    })),
  );
  await page.evaluate(
    (cards) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('teutonictrack');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('cards', 'readwrite');
          for (const c of cards) tx.objectStore('cards').put(c, c.id);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    cards,
  );
}

/** Seed strong cards, reload, weave the first (normal) round, and go on to the next one. */
async function reachFray(page: Page) {
  await page.goto('#/loom');
  await currentClue(page);
  await seedStrongCards(page);
  await page.reload();
  await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(fray(page)).toBeVisible();
}

/** The word being rebuilt, and each gap's character index and letter. */
async function frayWord(page: Page) {
  const word = (await fray(page).getAttribute('data-word'))!;
  const idx = await gaps(page).evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-index'))));
  return { word, chars: Array.from(word), idx };
}

test('a strong thread comes frayed and is rebuilt by tapping letters', async ({ page }) => {
  await reachFray(page);
  const { word, chars, idx } = await frayWord(page);
  expect(idx.length).toBeGreaterThan(0);
  expect(idx.length).toBeLessThan(chars.length + 1);
  for (const i of idx) {
    await letter(page, chars[i]).click();
    await page.locator(`.fray [data-index="${i}"]`).click();
  }
  await expect(loomStatus(page)).toContainText(`Rebuilt: ${word}`);
  await expect(page.getByRole('button', { name: 'Next ▸' })).toBeVisible();
  await expect(gaps(page)).toHaveCount(0);
});

test('letters can be dragged into gaps, phone viewport', async ({ page }) => {
  await reachFray(page);
  const { word, chars, idx } = await frayWord(page);
  for (const i of idx) await drag(page, letter(page, chars[i]), page.locator(`.fray [data-index="${i}"]`));
  await expect(loomStatus(page)).toContainText(`Rebuilt: ${word}`);
});

test('a wrong letter is refused kindly and the right one still works', async ({ page }) => {
  await reachFray(page);
  const { word, chars, idx } = await frayWord(page);
  const wrong = await page
    .getByRole('group', { name: 'Letters to place' })
    .getByRole('button')
    .evaluateAll((els, want) => els.map((e) => e.textContent!).find((t) => t.toLowerCase() !== want), chars[idx[0]].toLowerCase());
  expect(wrong, 'the tray always holds a decoy letter').toBeDefined();
  await letter(page, wrong!).click();
  await page.locator(`.fray [data-index="${idx[0]}"]`).click();
  await expect(loomStatus(page)).toContainText('Not that letter');
  await expect(gaps(page)).toHaveCount(idx.length);
  for (const i of idx) {
    await letter(page, chars[i]).click();
    await page.locator(`.fray [data-index="${i}"]`).click();
  }
  await expect(loomStatus(page)).toContainText(`Rebuilt: ${word}`);
});

test('Next after a fray goes on to another round', async ({ page }) => {
  await reachFray(page);
  const { chars, idx } = await frayWord(page);
  for (const i of idx) {
    await letter(page, chars[i]).click();
    await page.locator(`.fray [data-index="${i}"]`).click();
  }
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(fray(page).or(page.getByRole('button', { name: /^English corner/ }))).toBeVisible();
  await expect(loomStatus(page)).not.toContainText('Rebuilt');
});

test('never frays a thread on first sight', async ({ page }) => {
  await page.goto('#/loom');
  await solveRound(page);
  await page.getByRole('button', { name: 'Next ▸' }).click();
  await expect(page.getByRole('button', { name: /^English corner/ })).toBeVisible();
  await expect(fray(page)).toHaveCount(0);
});

test('reduced motion turns the letter transitions off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await reachFray(page);
  const duration = await letter(page, (await frayWord(page)).chars[(await frayWord(page)).idx[0]]).evaluate(
    (el) => getComputedStyle(el).transitionDuration,
  );
  expect(duration).toBe('0s');
});
