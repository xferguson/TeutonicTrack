/** The lazy chunk that holds the opening thread: only this one is rewritten, so the other node files load untouched. */
export const OPENING_THREAD_CHUNK = '**/assets/function-manner-quantity-yes-and-no-01-*.js';

/** How the opening thread starts in the minified bundle. */
export const OPENING_THREAD_MARKER = 'id:`not`,tier:`function`,gloss:`not`,';

/** Add `fields` to the opening thread in bundled source; throws if the thread is not found. */
export function injectFields(source: string, fields: string): string {
  if (!source.includes(OPENING_THREAD_MARKER))
    throw new Error(`injectFields: bundle format changed, the pattern ${OPENING_THREAD_MARKER} was not found`);
  return source.replace(OPENING_THREAD_MARKER, (m) => `${m}${fields},`);
}
