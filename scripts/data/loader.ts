import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mergeWords, parseCsv, type Pos, type Word } from './wordlist.ts';

/** Source sheets, in the order words are listed: file stem under `data/source/`. */
const SHEETS: { pos: Pos; stem: string }[] = [
  { pos: 'adverb', stem: 'loom-adverbs' },
  { pos: 'noun', stem: 'loom-nouns' },
  { pos: 'verb', stem: 'loom-verbs' },
  { pos: 'adjective', stem: 'loom-adjectives' },
];

const read = (dir: string, file: string) => parseCsv(readFileSync(join(dir, file), 'utf8'));

/** Load and merge every sheet in `dir` with its `-added` translations. */
export function loadWords(dir: string): Word[] {
  return SHEETS.flatMap(({ pos, stem }) => mergeWords(pos, read(dir, `${stem}.csv`), read(dir, `${stem}-added.csv`)));
}
