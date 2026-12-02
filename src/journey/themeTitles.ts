/** Readable names for the D5 categories, keyed by the hyphenated theme used in file names (`climate-scenery`). */
export const THEME_TITLES: Readonly<Record<string, string>> = {
  'manner-quantity-yes-and-no': 'manner, quantity, yes and no',
  time: 'time',
  'place-and-motion': 'place and motion',
  verbs: 'Verbs',
  general: 'General words',
  adjectives: 'Adjectives',
  family: 'Family',
  'climate-scenery': 'Weather and landscape',
  'human-body': 'The human body',
  buildings: 'Buildings',
  home: 'The home',
  'countries-and-peoples': 'Countries and peoples',
  'reading-and-writing': 'Reading and writing',
  'food-and-drink': 'Food and drink',
  'vocations-and-shops': 'Jobs and shops',
  train: 'The train',
  'motor-and-bicycle': 'Motor and bicycle',
  animals: 'Animals',
  materials: 'Materials',
  'dress-and-toilet': 'Dress and toilet',
  'hotel-and-restaurant': 'Hotel and restaurant',
  ship: 'The ship',
  tools: 'Tools',
  'fruit-and-trees': 'Fruit and trees',
  'eating-and-cooking': 'Eating and cooking',
  'cereals-and-vegetables': 'Cereals and vegetables',
};

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Title for node `index` (1-based) of a branch with `total` nodes; the number is dropped for a one-node branch. */
export function nodeTitle(tier: 'little' | 'core', theme: string, index: number, total: number): string {
  const key = theme.replace(/_/g, '-');
  const label = THEME_TITLES[key] ?? sentence(key.replace(/-/g, ' '));
  const base = tier === 'little' ? `Little words: ${label}` : label;
  return total > 1 ? `${base} ${index}` : base;
}

/** Title for a sound-rule node, from the rule's catalogue title (e.g. "English th ↔ d"). */
export const soundTitle = (ruleTitle: string): string => `Sound rule: ${ruleTitle}`;
