import { expect, test, type Page } from '@playwright/test';

/**
 * Replace speechSynthesis with a fake that models late-loading voices:
 * getVoices() is empty until `voiceschanged` fires (window.__loadVoices()).
 */
async function fakeSpeech(page: Page, voiceLangs: string[]) {
  await page.addInitScript((langs) => {
    const w = window as unknown as Record<string, unknown>;
    const target = new EventTarget();
    let loaded = false;
    w.__spoken = [] as string[];
    w.__loadVoices = () => {
      loaded = true;
      target.dispatchEvent(new Event('voiceschanged'));
    };
    const synth = {
      getVoices: () => (loaded ? langs.map((lang) => ({ lang, name: lang, localService: true })) : []),
      speak: (u: { text: string; onend?: () => void }) => {
        (w.__spoken as string[]).push(u.text);
        u.onend?.();
      },
      cancel: () => {},
      addEventListener: target.addEventListener.bind(target),
      removeEventListener: target.removeEventListener.bind(target),
    };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    w.SpeechSynthesisUtterance = class {
      lang = '';
      voice = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    };
  }, voiceLangs);
}

const row = (page: Page, name: string) => page.getByRole('group', { name: 'Languages on the Loom' }).locator('.language-row', { hasText: name });

test('settings shows which languages have a voice, updating when voices load late', async ({ page }) => {
  await fakeSpeech(page, ['de-DE', 'no-NO']);
  await page.goto('#/settings');
  await expect(row(page, 'German')).toContainText('no voice on this device');

  await page.evaluate(() => (window as unknown as { __loadVoices(): void }).__loadVoices());
  await expect(row(page, 'German')).toContainText('voice available');
  await expect(row(page, 'Norwegian')).toContainText('voice available');
  await expect(row(page, 'Dutch')).toContainText('no voice on this device');
  await expect(row(page, 'Icelandic')).toContainText('no voice on this device');
});

test('the voice status does not change a language checkbox name', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await page.goto('#/settings');
  const box = page.getByRole('checkbox', { name: 'Icelandic', exact: true });
  await expect(box).toBeVisible();
  await expect(box).toHaveAccessibleDescription('no voice on this device');
});

test('the first tap unlocks speech with a silent utterance', async ({ page }) => {
  await fakeSpeech(page, ['de-DE']);
  await page.goto('#/settings');
  expect(await page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken)).toEqual([]);
  await page.getByRole('heading', { name: 'Settings' }).tap();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __spoken: string[] }).__spoken))
    .toEqual(['']);
});
