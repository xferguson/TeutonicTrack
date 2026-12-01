/** Rule ids the learner has learned (finished the Detective puzzle for). */
export type Learned = ReadonlySet<string>;

const isCleanId = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.trim() === v;

/** Stored learned rules; entries that aren't ids are dropped. Null if it isn't a rulebook at all. */
export function parseRulebook(raw: unknown): Learned | null {
  if (typeof raw !== 'object' || raw === null || !Array.isArray((raw as { learned?: unknown }).learned)) return null;
  const list = (raw as { learned: unknown[] }).learned;
  const ids = list.filter(isCleanId);
  if (ids.length !== list.length) console.warn('Dropped invalid entries from the stored rulebook', list);
  return new Set(ids);
}

/** The form saved to the `rulebook` store. */
export function serialiseRulebook(learned: Learned): { learned: string[] } {
  return { learned: [...learned] };
}
