import { expect, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import type { LangCode, Thread } from '../src/contracts/content';
import { LANGUAGES } from '../src/lang/languages';

/**
 * Helpers that read the board instead of assuming which word is on it,
 * so the specs survive reordering or extending the sample content.
 */

const CLUE = /^English corner: (.+)$/;

const THREAD_DIR = new URL('../data/threads/', import.meta.url);

/** The threads in one generated node file, e.g. `function-time-01.json`. */
export const threadsOfFile = (name: string): Thread[] => JSON.parse(readFileSync(new URL(name, THREAD_DIR), 'utf8')) as Thread[];

/** Every thread the app serves (the sheet content), read from the generated files. */
export const allThreads: Thread[] = readdirSync(THREAD_DIR)
  .filter((f) => f.endsWith('.json'))
  .flatMap(threadsOfFile);

/** The English clue currently shown on the Loom. */
export async function currentClue(page: Page): Promise<string> {
  const corner = page.getByRole('button', { name: CLUE });
  await expect(corner).toBeVisible();
  const label = (await corner.getAttribute('aria-label')) ?? '';
  return CLUE.exec(label)![1];
}

/** The thread whose English form is on the board (English forms are unique; a unit test checks it). */
export async function currentThread(page: Page): Promise<Thread> {
  const clue = await currentClue(page);
  const thread = allThreads.find((t) => t.forms.en === clue);
  if (!thread) throw new Error(`no thread has the English form "${clue}"`);
  return thread;
}

/** The Loom's own status line (scoped, so the app's update banner can't match). */
export const loomStatus = (page: Page) => page.getByRole('region', { name: 'The Loom' }).getByRole('status');

export const langName =(code: LangCode) => LANGUAGES.find((l) => l.code === code)!.name;

/** Tap the tile showing `word`, then the corner for `lang`, and check it landed. */
export async function placeWord(page: Page, word: string, lang: LangCode) {
  // identical forms (sv/da "hus") are interchangeable, so any matching tile will do
  await page.getByRole('button', { name: word, exact: true }).first().click();
  await page.getByRole('button', { name: `${langName(lang)} corner, empty` }).click();
  await expect(page.getByRole('button', { name: `${langName(lang)} corner: ${word}` })).toBeVisible();
}

/** Complete the round on the board by placing every empty corner's word. Returns its thread. */
export async function solveRound(page: Page): Promise<Thread> {
  const thread = await currentThread(page);
  const empty = await page.getByRole('button', { name: / corner, empty$/ }).evaluateAll((els) =>
    els.map((e) => e.getAttribute('data-lang')),
  );
  for (const lang of empty as LangCode[]) await placeWord(page, thread.forms[lang]!, lang);
  await expect(loomStatus(page)).toHaveText(`Woven: ${thread.gloss}.`);
  return thread;
}
