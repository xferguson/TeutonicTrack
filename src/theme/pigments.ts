import type { LangCode } from '../contracts/content';

export type ThemeName = 'light' | 'dark';

export interface Pigment {
  /** The scribe's name for the ink. */
  name: string;
  /** `#rrggbb` on cream paper. */
  light: string;
  /** `#rrggbb` on candle-lit vellum. */
  dark: string;
}

/**
 * One manuscript pigment per language, the single place colours are chosen.
 * `pigmentTokens.ts` generates the `--lang-<code>` and `--paper` custom properties in `tokens.css` from this table at build time.
 * The values were tuned so every pair stays at least 12 apart (CIE76) for normal vision,
 * protanopia, deuteranopia and tritanopia, and 3:1 against the paper (see colourBlind.test.ts).
 */
export const PIGMENTS: Record<LangCode, Pigment> = {
  en: { name: 'vermilion', light: '#95160a', dark: '#d66f40' },
  de: { name: 'lapis', light: '#3768ca', dark: '#0a95fa' },
  nl: { name: 'verdigris', light: '#1c7a4b', dark: '#81d59d' },
  af: { name: 'ochre', light: '#976e00', dark: '#e9a136' },
  sv: { name: 'oak-gall', light: '#5d198c', dark: '#cbaaf4' },
  nb: { name: 'sepia', light: '#582c20', dark: '#b17d65' },
  da: { name: 'slate', light: '#41535f', dark: '#788c8f' },
  is: { name: 'rose madder', light: '#ae528d', dark: '#ffafd4' },
};

export const PAPER: Record<ThemeName, string> = { light: '#f6f1e7', dark: '#1d1a16' };
