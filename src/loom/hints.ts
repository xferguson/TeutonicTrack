/** A tile shows a spelling hint once it has been placed wrongly this many times. */
export const HINT_AFTER_MISSES = 2;

export const GENERIC_HINT = 'No special letters here, so look at the vowels and the ending.';

interface Cue {
  letters: string[];
  languages: string[];
}

/** Letters and digraphs that point towards some languages (one table, easy to extend). */
const CUES: Cue[] = [
  { letters: ['å'], languages: ['Swedish', 'Norwegian', 'Danish'] },
  { letters: ['æ', 'ø'], languages: ['Norwegian', 'Danish'] },
  { letters: ['ä'], languages: ['German', 'Swedish'] },
  { letters: ['ö'], languages: ['German', 'Swedish', 'Icelandic'] },
  { letters: ['ü', 'ß'], languages: ['German'] },
  { letters: ['ij'], languages: ['Dutch'] },
  { letters: ['þ', 'ð'], languages: ['Icelandic'] },
];

export function showHint(misses: number | undefined): boolean {
  return (misses ?? 0) >= HINT_AFTER_MISSES;
}

/** Maps a form to a spelling cue naming candidate languages, never the answer outright. */
export function hintFor(form: string): string {
  const text = form.toLowerCase();
  const languages = new Set<string>();
  for (const cue of CUES)
    if (cue.letters.some((l) => text.includes(l))) for (const l of cue.languages) languages.add(l);
  if (languages.size === 0) return GENERIC_HINT;
  return `Its spelling points towards: ${[...languages].join(', ')}.`;
}
