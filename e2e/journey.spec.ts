import { expect, test, type Page } from '@playwright/test';
import { currentThread, solveRound } from './loom';
import { readStore } from './support/idb';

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
  await expect(node(page, 'Little words')).toHaveText(/unlocked/);
  await expect(node(page, 'Little words')).toBeEnabled();
  for (const locked of ['Home and kin', 'Sun and sea', 'Things we do']) {
    await expect(node(page, locked)).toHaveText(/\blocked\b/);
    await expect(node(page, locked)).toBeDisabled();
  }
});

test('finishing a node unlocks its neighbours, and the learner picks the route', async ({ page }) => {
  await page.goto('#/journey');
  await node(page, 'Little words').click();

  // choosing a node sends the learner to the Loom, on that node's first thread
  await expect(page).toHaveURL(/#\/loom$/);
  const first = await currentThread(page);
  expect(first.tier).toBe('function');

  await weave(page, 10);
  await page.getByRole('link', { name: 'Journey' }).click();

  await expect(node(page, 'Little words')).toHaveText(/done/);
  await expect(node(page, 'Home and kin')).toHaveText(/unlocked/);
  await expect(node(page, 'Sun and sea')).toHaveText(/unlocked/);
  await expect(node(page, 'Things we do')).toHaveText(/\blocked\b/);

  // pick the route: the Loom now opens on a thread from that node
  await node(page, 'Sun and sea').click();
  await expect(page).toHaveURL(/#\/loom$/);
  const next = await currentThread(page);
  expect(['water', 'sun', 'day', 'green', 'ship']).toContain(next.id);
});

test('the Loom plays only the chosen node, says so, and can go back to all threads', async ({ page }) => {
  const sunAndSea = ['water', 'sun', 'day', 'green', 'ship'];
  await page.goto('#/journey');
  await node(page, 'Little words').click();
  await weave(page, 10);
  await page.getByRole('link', { name: 'Journey' }).click();
  await node(page, 'Sun and sea').click();

  await expect(page.getByText('Playing: Sun and sea')).toBeVisible();
  for (let i = 0; i < 7; i++) {
    expect(sunAndSea).toContain((await currentThread(page)).id);
    await solveRound(page);
    await page.getByRole('button', { name: 'Next ▸' }).click();
  }

  await page.getByRole('button', { name: 'All threads' }).click();
  await expect(page.getByText(/^Playing:/)).toHaveCount(0);
});

test('progress and the chosen node survive a reload', async ({ page }) => {
  await page.goto('#/journey');
  await node(page, 'Little words').click();
  await weave(page, 10);
  await expect.poll(async () => ((await storedJourney(page, 'completed')) as string[] | undefined)?.length).toBe(10);
  await page.goto('#/journey');
  await page.reload();
  await expect(node(page, 'Little words')).toHaveText(/done/);
  await expect(node(page, 'Little words')).toHaveAttribute('aria-current', 'true');
});

test('a partly woven node shows its progress and stays unlocked', async ({ page }) => {
  await page.goto('#/journey');
  await node(page, 'Little words').click();
  await weave(page, 2);
  await page.getByRole('link', { name: 'Journey' }).click();
  await expect(node(page, 'Little words')).toHaveText(/2 of 10/);
  await expect(node(page, 'Home and kin')).toBeDisabled();
});
