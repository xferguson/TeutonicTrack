import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyCorrections, parseCorrections, type SheetName } from './corrections.ts';
import { mergeWords, parseCsv, type Pos, type Word } from './wordlist.ts';

/** Source sheets, in the order words are listed: file stem under `data/source/`. */
const SHEETS: { pos: Pos; sheet: SheetName }[] = [
  { pos: 'adverb', sheet: 'adverbs' },
  { pos: 'noun', sheet: 'nouns' },
  { pos: 'verb', sheet: 'verbs' },
  { pos: 'adjective', sheet: 'adjectives' },
];

const read = (dir: string, file: string) => parseCsv(readFileSync(join(dir, file), 'utf8'));

/** Load every sheet in `dir`, merge its `-added` translations, and apply `corrections.csv` if there is one. */
export function loadWords(dir: string): Word[] {
  const file = join(dir, 'corrections.csv');
  const corrections = existsSync(file) ? parseCorrections(readFileSync(file, 'utf8')) : [];
  return SHEETS.flatMap(({ pos, sheet }) => {
    const fixed = applyCorrections(sheet, read(dir, `loom-${sheet}.csv`), read(dir, `loom-${sheet}-added.csv`), corrections);
    return mergeWords(pos, fixed.source, fixed.added);
  });
}
