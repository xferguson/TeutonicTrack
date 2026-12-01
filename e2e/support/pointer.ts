import { expect, type Locator, type Page } from '@playwright/test';

export type Target = Locator | { x: number; y: number };

async function centre(loc: Locator) {
  const b = (await loc.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/**
 * Raw mouse input does not wait for layout like click() does, so wait until the source
 * and the target have held still for a few samples (returning tiles glide, the page may reflow).
 */
export async function settled(from: Locator, to: Target) {
  let last = '';
  let same = 0;
  await expect
    .poll(
      async () => {
        const here = await centre(from);
        const there = 'x' in to ? to : await centre(to);
        const now = JSON.stringify([here, there]);
        same = now === last ? same + 1 : 0;
        last = now;
        return same >= 3;
      },
      { intervals: [50] },
    )
    .toBe(true);
  return JSON.parse(last) as [{ x: number; y: number }, { x: number; y: number }];
}

/** Drag with real pointer events: press, stepped moves, release. */
export async function drag(page: Page, from: Locator, to: Target) {
  const [start, end] = await settled(from, to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 8 });
  await page.mouse.up();
}
