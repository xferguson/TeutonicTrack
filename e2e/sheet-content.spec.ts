import { expect, test, type Page } from '@playwright/test';
import { solveRound, threadsOfFile } from './loom';
import { seedStore } from './support/idb';

const node = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${title},`) });

const FIRST = 'Little words: manner, quantity, yes and no 1';

test('the Journey serves the sheet: finishing the first little-words node unlocks themed core nodes', async ({ page }) => {
  await page.goto('#/journey');
  await expect(node(page, FIRST)).toHaveText(/unlocked/);
  await expect(node(page, 'Verbs 1')).toHaveText(/\blocked\b/);
  await expect(node(page, 'Verbs 1')).toBeDisabled();

  await node(page, FIRST).click();
  await expect(page).toHaveURL(/#\/loom$/);
  await expect(page.getByText(`Playing: ${FIRST}`)).toBeVisible();

  const total = threadsOfFile('function-manner-quantity-yes-and-no-01.json').length;
  for (let i = 0; i < total; i++) {
    await solveRound(page);
    if (i < total - 1) await page.getByRole('button', { name: 'Next ▸' }).click();
  }
  await page.getByRole('link', { name: 'Journey' }).click();

  await expect(node(page, FIRST)).toHaveText(/done/);
  await expect(node(page, 'Verbs 1')).toHaveText(/unlocked/);
  await expect(node(page, 'Verbs 1')).toBeEnabled();
});

test('after a reload the Loom opens straight on the chosen node, never first on another word', async ({ page }) => {
  const animals = threadsOfFile('core-animals-01.json').map((t) => t.forms.en);
  await page.goto('#/loom');
  await expect(page.getByRole('button', { name: /^English corner: / })).toBeVisible();
  await seedStore(page, 'journey', 'chosen', 'core-animals-01');
  // record every English clue the Loom ever shows, from the first paint on
  await page.addInitScript(() => {
    const seen: string[] = ((window as unknown as { __clues: string[] }).__clues = []);
    new MutationObserver(() => {
      for (const el of document.querySelectorAll('[aria-label^="English corner: "]')) {
        const clue = el.getAttribute('aria-label')!.slice('English corner: '.length);
        if (seen.at(-1) !== clue) seen.push(clue);
      }
    }).observe(document, { subtree: true, childList: true, attributes: true });
  });
  // a slow phone makes the stored choice arrive after the words, which is when a jump would show
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 8 });
  await page.reload();
  await expect(page.getByText('Playing: Animals 1')).toBeVisible({ timeout: 20_000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const clues = await page.evaluate(() => (window as unknown as { __clues: string[] }).__clues);
  expect(clues.length).toBeGreaterThan(0);
  for (const clue of clues) expect(animals, `the Loom showed "${clue}" before the chosen node`).toContain(clue);
});

test('the sheet content plays offline after one visit', async ({ page, context }) => {
  await page.goto('#/journey');
  await expect(node(page, FIRST)).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(node(page, FIRST)).toBeVisible();
  await node(page, FIRST).click();
  await solveRound(page);
});
