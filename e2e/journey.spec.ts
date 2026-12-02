import { expect, test, type Page } from '@playwright/test';
import { currentThread, solveRound, threadsOfFile } from './loom';
import { readStore } from './support/idb';

// The sheet's first little-words node, and the core nodes it opens (see data/journey/branches.json).
const FIRST = 'Little words: manner, quantity, yes and no 1';
const FIRST_FILE = 'function-manner-quantity-yes-and-no-01.json';
const NEXT = 'Little words: manner, quantity, yes and no 2';
const VERBS = 'Verbs 1';
const GENERAL = 'General words 1';
const ADJECTIVES = 'Adjectives 1';
const idsOf = (file: string) => threadsOfFile(file).map((t) => t.id);

const node = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^${title},`) });

const storedJourney = (page: Page, key: string) => readStore(page, 'journey', key);

/** Weave `count` rounds on the Loom, one after another. */
async function weave(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    await solveRound(page);
    if (i < count - 1) await page.getByRole('button', { name: 'Next ▸' }).click();
  }
}

test('starts with the little words open and the rest locked', async ({ page }) => {
  await page.goto('#/journey');
  await expect(page.getByRole('heading', { name: 'Journey' })).toBeVisible();
  for (const open of [FIRST, 'Little words: time 1', 'Little words: place and motion 1']) {
    await expect(node(page, open)).toHaveText(/unlocked/);
    await expect(node(page, open)).toBeEnabled();
  }
  for (const locked of [NEXT, VERBS, GENERAL, ADJECTIVES]) {
    await expect(node(page, locked)).toHaveText(/\blocked\b/);
    await expect(node(page, locked)).toBeDisabled();
  }
});

test('finishing a node unlocks its neighbours, and the learner picks the route', async ({ page }) => {
  await page.goto('#/journey');
  await node(page, FIRST).click();

  // choosing a node sends the learner to the Loom, on that node's first thread
  await expect(page).toHaveURL(/#\/loom$/);
  const first = await currentThread(page);
  expect(first.tier).toBe('function');

  await weave(page, idsOf(FIRST_FILE).length);
  await page.getByRole('link', { name: 'Journey' }).click();

  await expect(node(page, FIRST)).toHaveText(/done/);
  for (const open of [NEXT, VERBS, GENERAL]) await expect(node(page, open)).toHaveText(/unlocked/);
  await expect(node(page, ADJECTIVES)).toHaveText(/\blocked\b/);

  // pick the route: the Loom now opens on a thread from that node
  await node(page, VERBS).click();
  await expect(page).toHaveURL(/#\/loom$/);
  const next = await currentThread(page);
  expect(idsOf('core-verbs-01.json')).toContain(next.id);
});

test('the Loom plays only the chosen node, says so, and can go back to all threads', async ({ page }) => {
  const verbs = idsOf('core-verbs-01.json');
  await page.goto('#/journey');
  await node(page, FIRST).click();
  await weave(page, idsOf(FIRST_FILE).length);
  await page.getByRole('link', { name: 'Journey' }).click();
  await node(page, VERBS).click();

  await expect(page.getByText(`Playing: ${VERBS}`)).toBeVisible();
  for (let i = 0; i < 7; i++) {
    expect(verbs).toContain((await currentThread(page)).id);
    await solveRound(page);
    await page.getByRole('button', { name: 'Next ▸' }).click();
  }

  await page.getByRole('button', { name: 'All threads' }).click();
  await expect(page.getByText(/^Playing:/)).toHaveCount(0);
});

test('progress and the chosen node survive a reload', async ({ page }) => {
  await page.goto('#/journey');
  await node(page, FIRST).click();
  await weave(page, idsOf(FIRST_FILE).length);
  await expect.poll(async () => ((await storedJourney(page, 'completed')) as string[] | undefined)?.length).toBe(idsOf(FIRST_FILE).length);
  await page.goto('#/journey');
  await page.reload();
  await expect(node(page, FIRST)).toHaveText(/done/);
  await expect(node(page, FIRST)).toHaveAttribute('aria-current', 'true');
});

test('a partly woven node shows its progress and stays unlocked', async ({ page }) => {
  await page.goto('#/journey');
  await node(page, FIRST).click();
  await weave(page, 2);
  await page.getByRole('link', { name: 'Journey' }).click();
  await expect(node(page, FIRST)).toHaveText(new RegExp(`2 of ${idsOf(FIRST_FILE).length}`));
  await expect(node(page, NEXT)).toBeDisabled();
});
