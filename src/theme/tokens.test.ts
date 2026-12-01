import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../lang/languages';
import { PAPER, PIGMENTS } from './pigments';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

/** The `:root` block of each theme: light is the first, dark sits inside the media query. */
const [lightBlock, darkBlock] = css.split('@media (prefers-color-scheme: dark)');

const hex = (block: string, name: string) =>
  new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)?.[1].toLowerCase();

describe('tokens.css matches the pigment table', () => {
  it.each(LANGUAGES.map((l) => l.code))('%s has the same ink in both themes', (code) => {
    expect(hex(lightBlock, `lang-${code}`)).toBe(PIGMENTS[code].light);
    expect(hex(darkBlock, `lang-${code}`)).toBe(PIGMENTS[code].dark);
  });

  it('has the same paper in both themes', () => {
    expect(hex(lightBlock, 'paper')).toBe(PAPER.light);
    expect(hex(darkBlock, 'paper')).toBe(PAPER.dark);
  });

  it('declares a dark theme through prefers-color-scheme', () => {
    expect(darkBlock).toBeDefined();
  });
});
