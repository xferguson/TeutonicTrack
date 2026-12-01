import { expect, test, type Locator, type Page } from '@playwright/test';
import type { LangCode } from '../src/contracts/content';
import { currentThread, langName, loomStatus } from './loom';

/** Drag with real pointer events: press, stepped moves, release. */
async function drag(page: Page, from: Locator, to: { x: number; y: number }) {
  // a tile that just returned glides back; start only once it has settled
  let box = (await from.boundingBox())!;
  await expect
    .poll(async () => {
      const next = (await from.boundingBox())!;
      const still = next.x === box.x && next.y === box.y;
      box = next;
      return still;
    })
    .toBe(true);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

async function centre(loc: Locator) {
  const b = (await loc.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

const tile = (page: Page, word: string) => page.getByRole('button', { name: word, exact: true }).first();
const emptyCorner = (page: Page, lang: LangCode) =>
  page.getByRole('button', { name: `${langName(lang)} corner, empty` });
/** A point on the page that is on no corner. */
const NOWHERE = { x: 5, y: 5 };

test('completes a round by dragging, phone viewport', async ({ page }) => {
  await page.goto('#/loom');
  const thread = await currentThread(page);
  for (const lang of ['de', 'nl'] as const) {
    const word = thread.forms[lang]!;
    await drag(page, tile(page, word), await centre(emptyCorner(page, lang)));
    await expect(page.getByRole('button', { name: `${langName(lang)} corner: ${word}` })).toBeVisible();
  }
  await expect(loomStatus(page)).toHaveText(`Woven: ${thread.gloss}.`);
});

test('dropping outside a corner returns the tile with no miss', async ({ page }) => {
  await page.goto('#/loom');
  const thread = await currentThread(page);
  const word = thread.forms.de!;
  const before = (await tile(page, word).boundingBox())!;
  for (let i = 0; i < 3; i++) await drag(page, tile(page, word), NOWHERE);
  await expect(loomStatus(page)).toHaveText('Tap a word, then tap its language.');
  await expect(page.locator('.hint')).toHaveCount(0);
  // the tile glides back, so wait for it to settle
  await expect.poll(async () => (await tile(page, word).boundingBox())!.x).toBeCloseTo(before.x, 0);
  await expect.poll(async () => (await tile(page, word).boundingBox())!.y).toBeCloseTo(before.y, 0);
});

test('two misses on a tile show a spelling hint, not the answer', async ({ page }) => {
  await page.goto('#/loom');
  const thread = await currentThread(page);
  const { de, nl } = thread.forms;
  test.skip(de === nl, 'needs distinct forms');
  for (let i = 0; i < 2; i++) {
    await expect(page.locator('.hint')).toHaveCount(0);
    await drag(page, tile(page, nl!), await centre(emptyCorner(page, 'de')));
    await expect(loomStatus(page)).toContainText('Not German');
  }
  const hint = page.locator('.hint');
  await expect(hint).toBeVisible();
  await expect(hint).toContainText(`“${nl}”`);
  await expect(hint).not.toContainText(/answer/i);
});

test('tap-tap still works after a drag attempt', async ({ page }) => {
  await page.goto('#/loom');
  const thread = await currentThread(page);
  const word = thread.forms.de!;
  await drag(page, tile(page, word), NOWHERE);
  await tile(page, word).click();
  await emptyCorner(page, 'de').click();
  await expect(page.getByRole('button', { name: `German corner: ${word}` })).toBeVisible();
});
