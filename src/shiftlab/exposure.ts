import type { LangCode, Thread } from '../contracts/content';

/** Exposures a rule needs before its lab unlocks. */
export const UNLOCK_THRESHOLD = 3;

/** Exposure count per rule id. */
export type ExposureCounts = Readonly<Record<string, number>>;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The distinct rule ids a thread's form in `lang` is tagged with. */
export function rulesShown(thread: Thread, lang: LangCode): string[] {
  return [...new Set(thread.rules?.[lang] ?? [])];
}

/** A copy of `counts` with one more exposure for each id (ids are expected to be distinct). */
export function addExposures(counts: ExposureCounts, ids: readonly string[]): ExposureCounts {
  const next = { ...counts };
  for (const id of ids) next[id] = (next[id] ?? 0) + 1;
  return next;
}

export function isUnlocked(counts: ExposureCounts, ruleId: string): boolean {
  return (counts[ruleId] ?? 0) >= UNLOCK_THRESHOLD;
}

/** Stored counts, with entries that aren't positive whole numbers dropped. Null if it isn't a counts object. */
export function parseExposure(raw: unknown): ExposureCounts | null {
  if (!isRecord(raw) || !isRecord(raw.counts)) return null;
  const counts: Record<string, number> = {};
  for (const [id, n] of Object.entries(raw.counts)) {
    if (id === '__proto__' || !Number.isInteger(n) || (n as number) < 1) {
      console.warn('Dropped invalid stored rule exposure', id, n);
      continue;
    }
    counts[id] = n as number;
  }
  return counts;
}
