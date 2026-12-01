import { PAPER, PIGMENTS, type ThemeName } from './pigments';

/** Where `tokens.css` asks for the generated colour custom properties. */
export const PIGMENT_MARKER = '/* @pigment-tokens */';

const declarations = (theme: ThemeName) =>
  [`--paper: ${PAPER[theme]};`, ...Object.entries(PIGMENTS).map(([code, p]) => `--lang-${code}: ${p[theme]};`)]
    .map((line) => `  ${line}`)
    .join('\n');

/** The paper and per-language ink custom properties for both themes, generated from `PIGMENTS` and `PAPER`. */
export const pigmentTokensCss = () =>
  `:root {\n${declarations('light')}\n}\n@media (prefers-color-scheme: dark) {\n  :root {\n${declarations('dark').replace(/^/gm, '  ')}\n  }\n}`;

export function injectPigmentTokens(css: string): string {
  if (!css.includes(PIGMENT_MARKER)) throw new Error(`tokens.css is missing the ${PIGMENT_MARKER} marker`);
  return css.replace(PIGMENT_MARKER, pigmentTokensCss());
}

/** Vite plugin: fills the marker in `tokens.css` at build time, so the colours are in the stylesheet from first paint. */
export function pigmentsPlugin() {
  return {
    name: 'teutonic-pigment-tokens',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      return id.split('?')[0].endsWith('/theme/tokens.css') ? injectPigmentTokens(code) : null;
    },
  };
}
