import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../lang/languages';
import { PAPER, PIGMENTS } from './pigments';
import postcss from 'postcss';
import { PIGMENT_MARKER, pigmentTokensCss, pigmentsPlugin, pigmentsPostcss } from './pigmentTokens';

const source = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');
const css = postcss([pigmentsPostcss]).process(source, { from: undefined }).css;

/** The `:root` block of each theme: light is the first, dark sits inside the media query. */
const [lightBlock, darkBlock] = css.split('@media (prefers-color-scheme: dark)');

const hex = (block: string, name: string) =>
  new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`).exec(block)?.[1].toLowerCase();

describe('tokens.css gets its colours from the pigment table', () => {
  it('holds no hand-written ink or paper values', () => {
    expect(source).toContain(PIGMENT_MARKER);
    expect(source).not.toMatch(/--(lang-[a-z]{2}|paper):\s*#/);
  });

  it.each(LANGUAGES.map((l) => l.code))('%s has the table ink in both themes', (code) => {
    expect(hex(lightBlock, `lang-${code}`)).toBe(PIGMENTS[code].light);
    expect(hex(darkBlock, `lang-${code}`)).toBe(PIGMENTS[code].dark);
  });

  it('has the table paper in both themes', () => {
    expect(hex(lightBlock, 'paper')).toBe(PAPER.light);
    expect(hex(darkBlock, 'paper')).toBe(PAPER.dark);
  });

  it('declares a dark theme through prefers-color-scheme', () => {
    expect(darkBlock).toBeDefined();
  });

  it('generates a block per theme', () => {
    expect(pigmentTokensCss()).toMatch(/prefers-color-scheme: dark/);
  });

  it('leaves no marker behind', () => {
    expect(css).not.toContain(PIGMENT_MARKER);
  });

  it('is registered with Vite as a PostCSS plugin', () => {
    expect(pigmentsPlugin().config().css.postcss.plugins).toContain(pigmentsPostcss);
  });
});
