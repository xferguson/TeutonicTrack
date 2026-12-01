/**
 * The Journey map for the sample content: little words first (Bodmer's order), then two core-word
 * branches that meet again. Nodes are small because the sample has only 24 threads; the real map
 * will use themed sets of about 8–15. Checked by validateGraph against the content at load.
 */
export const SAMPLE_GRAPH: unknown = {
  nodes: [
    {
      id: 'little-words',
      title: 'Little words',
      kind: 'little',
      threads: ['and', 'i', 'you-singular', 'we', 'what', 'who', 'not', 'in', 'with', 'be'],
      next: ['home-and-kin', 'sun-and-sea'],
    },
    {
      id: 'home-and-kin',
      title: 'Home and kin',
      kind: 'core',
      threads: ['house', 'mother', 'father', 'hand', 'book', 'three'],
      next: ['things-we-do'],
    },
    {
      id: 'sun-and-sea',
      title: 'Sun and sea',
      kind: 'core',
      threads: ['water', 'sun', 'day', 'green', 'ship'],
      next: ['things-we-do'],
    },
    {
      id: 'things-we-do',
      title: 'Things we do',
      kind: 'core',
      threads: ['come', 'drink', 'give'],
      next: [],
    },
  ],
};
