import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyCorrections, parseCorrections, type Correction, type SheetName } from './corrections.ts';
import { mergeWords, parseCsv, type Pos, type Word } from './wordlist.ts';

/** Source sheets, in the order words are listed: file stem under `data/source/`. */
const SHEETS: { pos: Pos; sheet: SheetName }[] = [
  { pos: 'adverb', sheet: 'adverbs' },
  { pos: 'noun', sheet: 'nouns' },
  { pos: 'verb', sheet: 'verbs' },
  { pos: 'adjective', sheet: 'adjectives' },
];

/**
 * Overlays on the sheets, applied in this order; each is optional.
 * `corrections.csv` fixes slips; `alignment.csv` picks the cognate (or the more used word) for a set.
 * A later overlay may change a cell an earlier one already fixed.
 */
const OVERLAYS = ['corrections.csv', 'alignment.csv'];

const read = (dir: string, file: string) => parseCsv(readFileSync(join(dir, file), 'utf8'));

function readOverlay(dir: string, file: string): Correction[] {
  const path = join(dir, file);
  return existsSync(path) ? parseCorrections(readFileSync(path, 'utf8'), file) : [];
}

/** Load every sheet in `dir`, merge its `-added` translations, and apply the overlays that exist. */
export function loadWords(dir: string): Word[] {
  const overlays = OVERLAYS.map((file) => ({ file, corrections: readOverlay(dir, file) }));
  return SHEETS.flatMap(({ pos, sheet }) => {
    let tables = { source: read(dir, `loom-${sheet}.csv`), added: read(dir, `loom-${sheet}-added.csv`) };
    for (const { file, corrections } of overlays) {
      try {
        tables = applyCorrections(sheet, tables.source, tables.added, corrections);
      } catch (e) {
        throw new Error(`${file}: ${(e as Error).message}`, { cause: e });
      }
    }
    return mergeWords(pos, tables.source, tables.added);
  });
}
