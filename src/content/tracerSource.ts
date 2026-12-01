import type { ContentSource, Thread } from '../contracts/content';

/** Tracer-bullet content: a single thread. Replaced by sample data in I3. */
const HOUSE: Thread = {
  id: 'house',
  tier: 'core',
  gloss: 'house',
  forms: { en: 'house', de: 'Haus', nl: 'huis', af: 'huis', sv: 'hus', nb: 'hus', da: 'hus', is: 'hús' },
  rules: { de: ['ou-au'], nl: ['ou-ui'] },
};

export const tracerSource: ContentSource = {
  loadThreads: async () => [HOUSE],
};
