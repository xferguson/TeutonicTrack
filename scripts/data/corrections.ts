import { ADDED_LANGUAGES, LANGUAGE_CODES, SHEET_LANGUAGES, type LanguageCode } from './languages.ts';
import { parseCsv, parseEnglish } from './wordlist.ts';

/** Sheet names as used in `data/source/corrections.csv` (the file stem without `loom-`). */
export const SHEET_NAMES = ['nouns', 'adverbs', 'adjectives', 'verbs'] as const;
export type SheetName = (typeof SHEET_NAMES)[number];

/** One corrected cell. `row` is the 1-based data row of the sheet (the header is not counted). */
export interface Correction {
  sheet: SheetName;
  row: number;
  lang: LanguageCode;
  value: string;
  note: string;
}

const HEADER = ['sheet', 'row', 'lang', 'value', 'note'];

/**
 * Read and validate an overlay file (`corrections.csv` or `alignment.csv`).
 * Errors name the file and the offending correction (1-based, after the header).
 */
export function parseCorrections(text: string, file = 'corrections.csv'): Correction[] {
  const [header, ...rows] = parseCsv(text);
  if (!header || HEADER.some((h, i) => header[i]?.trim() !== h)) {
    throw new Error(`${file}: header must be "${HEADER.join(',')}"`);
  }
  return rows
    .filter((r) => r.some((c) => c.trim() !== ''))
    .map((r, i) => {
      const fail = (msg: string): never => {
        throw new Error(`${file}, correction ${i + 1}: ${msg}`);
      };
      const [sheet = '', rowText = '', lang = '', value = '', note = ''] = r.map((c) => c.trim());
      if (!(SHEET_NAMES as readonly string[]).includes(sheet)) fail(`unknown sheet "${sheet}" (expected ${SHEET_NAMES.join(', ')})`);
      if (!/^[1-9]\d*$/.test(rowText)) fail(`row "${rowText}" must be a positive whole number`);
      if (!(LANGUAGE_CODES as string[]).includes(lang)) fail(`unknown language "${lang}" (expected ${LANGUAGE_CODES.join(', ')})`);
      if (value === '') fail('empty value');
      return { sheet: sheet as SheetName, row: Number(rowText), lang: lang as LanguageCode, value, note };
    });
}

/** Where a language's cell lives: `source` columns are sv, da, nl, de after English; `added` columns are af, nb, is after the row number and English. */
function cellOf(lang: LanguageCode): { table: 'source' | 'added'; col: number } {
  if (lang === 'en') return { table: 'source', col: 0 };
  const s = SHEET_LANGUAGES.indexOf(lang);
  return s >= 0 ? { table: 'source', col: s + 1 } : { table: 'added', col: ADDED_LANGUAGES.indexOf(lang) + 2 };
}

/**
 * Apply the corrections for one sheet to its raw rows (header + data rows) and return new rows.
 * Correcting the English also updates the drafted row's English echo, so the alignment check still holds.
 * A correction that does not fit (row out of range, same value as now, a cell corrected twice) throws.
 */
export function applyCorrections(
  sheet: SheetName,
  source: string[][],
  added: string[][],
  corrections: Correction[],
): { source: string[][]; added: string[][] } {
  const tables = { source: source.map((r) => [...r]), added: added.map((r) => [...r]) };
  const addedByRow = new Map(tables.added.slice(1).map((r) => [Number(r[0]), r]));
  const done = new Set<string>();
  for (const c of corrections.filter((x) => x.sheet === sheet)) {
    const label = `${c.sheet} row ${c.row} ${c.lang}`;
    const sourceRow = tables.source[c.row];
    if (c.row < 1 || !sourceRow) throw new Error(`Correction for ${label}: row ${c.row} is out of range (1-${source.length - 1})`);
    const { table, col } = cellOf(c.lang);
    const target = table === 'source' ? sourceRow : addedByRow.get(c.row);
    if (!target) throw new Error(`Correction for ${label}: no drafted row ${c.row}`);
    if (done.has(label)) throw new Error(`Correction for ${label}: the same cell is corrected twice`);
    done.add(label);
    if ((target[col] ?? '').trim() === c.value) throw new Error(`Correction for ${label}: value is already "${c.value}"`);
    target[col] = c.value;
    if (c.lang === 'en') {
      const echo = addedByRow.get(c.row);
      if (echo) echo[1] = parseEnglish(c.value).text;
    }
  }
  return tables;
}
