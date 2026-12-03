import type { LangCode } from '../contracts/content';
import { LANGUAGES } from '../lang/languages';

/** One woven row: a mastered thread, recorded with the languages it was woven in. */
export interface TapestryRow {
  threadId: string;
  /** Languages in display order, never empty. */
  langs: LangCode[];
  /** How many times the thread has been completed. */
  weaves: number;
}

const ORDER = LANGUAGES.map((l) => l.code);

const sortLangs = (langs: readonly LangCode[]) => ORDER.filter((c) => langs.includes(c));

/** Weave a thread: adds its row, or updates the existing row (keeping its place). Pure. */
export function addWeave(rows: readonly TapestryRow[], threadId: string, langs: readonly LangCode[]): TapestryRow[] {
  const next = sortLangs(langs);
  const found = rows.some((r) => r.threadId === threadId);
  if (!found) return [...rows, { threadId, langs: next, weaves: 1 }];
  return rows.map((r) => (r.threadId === threadId ? { threadId, langs: next, weaves: r.weaves + 1 } : r));
}

function parseRow(raw: unknown): TapestryRow | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { threadId, langs, weaves } = raw as Record<string, unknown>;
  if (typeof threadId !== 'string' || threadId === '') return null;
  if (!Array.isArray(langs) || !Number.isInteger(weaves) || (weaves as number) < 1) return null;
  const known = sortLangs(langs as LangCode[]);
  if (known.length === 0 || langs.some((l) => !ORDER.includes(l as LangCode))) return null;
  return { threadId, langs: known, weaves: weaves as number };
}

/**
 * Validate stored tapestry data. Undefined (nothing stored) is an empty tapestry;
 * a value of the wrong shape is null. Invalid or duplicate rows are dropped, the first duplicate wins.
 */
export function parseTapestry(raw: unknown): TapestryRow[] | null {
  if (raw === undefined) return [];
  if (typeof raw !== 'object' || raw === null || !Array.isArray((raw as { rows?: unknown }).rows)) return null;
  const seen = new Set<string>();
  const out: TapestryRow[] = [];
  for (const item of (raw as { rows: unknown[] }).rows) {
    const row = parseRow(item);
    if (!row || seen.has(row.threadId)) continue;
    seen.add(row.threadId);
    out.push(row);
  }
  return out;
}
