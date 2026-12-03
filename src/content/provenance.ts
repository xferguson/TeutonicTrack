import type { LangCode } from '../contracts/content';

/** Where a language's words came from. */
export type Source = 'sheet' | 'drafted';

export interface Provenance {
  source: Source;
  /** True once a native speaker has checked a drafted language. */
  reviewed: boolean;
}

export type ProvenanceTable = Readonly<Record<LangCode, Provenance>>;

/**
 * Single source of truth for where each language's words come from
 * (docs/adr/2026-12-02-drafted-translations.md).
 * Flip `reviewed` to true once a native speaker has checked a drafted language.
 */
export const PROVENANCE: ProvenanceTable = {
  en: { source: 'sheet', reviewed: true },
  sv: { source: 'sheet', reviewed: true },
  da: { source: 'sheet', reviewed: true },
  nl: { source: 'sheet', reviewed: true },
  de: { source: 'sheet', reviewed: true },
  af: { source: 'drafted', reviewed: false },
  nb: { source: 'drafted', reviewed: false },
  is: { source: 'drafted', reviewed: false },
};

export const UNREVIEWED_LABEL = 'drafted, not yet checked by a native speaker';

export function isUnreviewed(code: LangCode, table: ProvenanceTable = PROVENANCE): boolean {
  const p = table[code];
  return p.source === 'drafted' && !p.reviewed;
}
