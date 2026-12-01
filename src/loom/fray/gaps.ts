/** Letters that show a sound rule, keyed by rule id in data/rules/catalogue.json (a test keeps the keys real). Unknown ids are ignored. */
export const RULE_LETTERS: Record<string, string[]> = {
  't-z': ['z'],
  't-tz': ['t', 'z'],
  'p-pf': ['p', 'f'],
  'p-f': ['f'],
  'k-ch': ['c', 'h'],
  'd-t': ['t'],
  'th-d': ['d'],
  'th-t': ['t'],
  'th-thorn': ['þ'],
  'th-eth': ['ð'],
  'd-eth': ['ð'],
  'sh-sch': ['s', 'c', 'h'],
  'v-b': ['b'],
  'f-v': ['v'],
  's-z': ['z'],
  'ou-au': ['a', 'u'],
  'i-ei': ['e', 'i'],
  'i-ij': ['i', 'j'],
  'ee-ie': ['i', 'e'],
  'umlaut-e-ae': ['ä'],
  't-d': ['d'],
  'p-b': ['b'],
  'k-g': ['g'],
};

const MAX_GAPS = 4;
const LETTER = /\p{L}/u;

/** How many letters to remove from a word with this many letters: about a third, at least one, at most four. */
export function gapCount(letters: number): number {
  if (letters <= 0) return 0;
  return Math.min(MAX_GAPS, Math.max(1, Math.floor(letters / 3)));
}

function shuffled<T>(xs: T[], rng: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const ALPHABET = Array.from('abcdefghijklmnopqrstuvwxyz');
export const DECOY_COUNT = 2;

/**
 * Distractor letters for the tray: letters from the thread's other forms (plausible confusions),
 * never one of the missing letters, topped up from a-z. Pure.
 */
export function pickDecoys(missing: string[], pool: string, rng: () => number, count = DECOY_COUNT): string[] {
  const banned = new Set(missing.map((l) => l.toLowerCase()));
  const pick = (candidates: string[], out: string[]) => {
    for (const l of shuffled(candidates, rng)) {
      if (out.length >= count) break;
      const k = l.toLowerCase();
      if (banned.has(k)) continue;
      banned.add(k);
      out.push(l);
    }
    return out;
  };
  const fromForms = pick(Array.from(pool).filter((c) => LETTER.test(c)), []);
  return pick(ALPHABET, fromForms);
}

export interface GapOptions {
  /** Rule ids tagged on this form; letters that show one are removed first. */
  rules?: string[];
  rng?: () => number;
}

/**
 * Which letters of `word` to remove (indices into `Array.from(word)`, sorted). Pure.
 * Only letters are removed. Letters that show a tagged sound rule come first, then the rest.
 */
export function chooseGaps(word: string, { rules = [], rng = Math.random }: GapOptions): number[] {
  const chars = Array.from(word);
  const letters = chars.flatMap((c, i) => (LETTER.test(c) ? [i] : []));
  const count = gapCount(letters.length);
  const wanted = new Set(rules.flatMap((r) => RULE_LETTERS[r] ?? []));
  const preferred = letters.filter((i) => wanted.has(chars[i].toLowerCase()));
  const others = letters.filter((i) => !preferred.includes(i));
  return [...shuffled(preferred, rng), ...shuffled(others, rng)].slice(0, count).sort((a, b) => a - b);
}
