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

/** The comment text that marks the spot in `tokens.css` (without the comment delimiters). */
const MARKER_TEXT = PIGMENT_MARKER.slice(2, -2).trim();

/** Minimal slice of the PostCSS API this plugin touches, so the module needs no postcss import. */
interface CommentNode {
  text: string;
  replaceWith(nodes: unknown): void;
}
interface Helpers {
  postcss: { parse(css: string): { nodes: unknown[] } };
}

/**
 * PostCSS plugin: swaps the marker comment for the generated tokens.
 * It runs after `@import` inlining, so it sees `tokens.css` however it is pulled in.
 */
export const pigmentsPostcss = {
  postcssPlugin: 'teutonic-pigment-tokens',
  Once(root: { walkComments(cb: (c: CommentNode) => void): void }, { postcss }: Helpers) {
    root.walkComments((comment) => {
      if (comment.text.trim() === MARKER_TEXT) comment.replaceWith(postcss.parse(pigmentTokensCss()).nodes);
    });
  },
};

/** Vite plugin: the colours land in the built stylesheet itself, so they are there from first paint. */
export function pigmentsPlugin() {
  return {
    name: 'teutonic-pigment-tokens',
    config: () => ({ css: { postcss: { plugins: [pigmentsPostcss] } } }),
  };
}
