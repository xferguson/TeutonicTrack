import { isProperName, modernDanishCase } from './danish-case.ts';
import { ADDED_LANGUAGES, LANGUAGE_CODES, LANGUAGES, SHEET_LANGUAGES, type LanguageCode } from './languages.ts';

export type Gender = 'm' | 'f' | 'n' | 'c';
export type Pos = 'noun' | 'verb' | 'adjective' | 'adverb';
export interface Form {
  text: string;
  gender?: Gender;
  plural?: true;
  /** A bracketed remark from the sheet that is not a gender or number marker, e.g. "+ dat.". */
  note?: string;
}
export interface Word {
  id: string;
  pos: Pos;
  category: string;
  forms: Record<LanguageCode, Form> & { en: Form & { gloss?: string } };
}

/** Category used when a sheet has no category column. */
const DEFAULT_CATEGORY: Record<Pos, string> = { noun: 'general', verb: 'verbs', adjective: 'adjectives', adverb: 'adverbs' };

/** Minimal RFC 4180 reader: quoted cells may hold commas, quotes and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Split on commas that are outside parentheses. */
const splitTopLevel = (s: string): string[] => {
  const parts: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += ch;
  }
  parts.push(cur);
  return parts;
};

/**
 * English keys are the first comma-separated alternative. Bracketed remarks are removed
 * from the text and kept together as a gloss, e.g. "to flee (run away from) (intrans.)".
 */
export function parseEnglish(cell: string): { text: string; gloss?: string } {
  const first = tidy(splitTopLevel(cell)[0] ?? '');
  const glosses: string[] = [];
  const text = tidy(first.replace(/\(([^)]*)\)/g, (_, g: string) => (glosses.push(g.trim()), '')));
  return glosses.length ? { text, gloss: glosses.join('; ') } : { text };
}

const ARTICLE_GENDER: Record<string, Gender> = { der: 'm', die: 'f', das: 'n' };
const MARKERS = new Set(['n', 'm', 'f', 'pl']);
const MARKER = /\s*\(([^)]*)\)\s*$/;

/**
 * Parse one target-language cell. A cell may list several alternatives on separate lines;
 * only one is shown at a time, so the first line is the one kept.
 * Only nouns carry gender, articles and plurals.
 */
export function parseForm(lang: LanguageCode, cell: string, pos: Pos = 'noun'): Form {
  const line = cell.split('\n').map(tidy).find((l) => l !== '');
  if (!line) throw new Error(`Empty ${LANGUAGES[lang].name} cell`);
  const marker = line.match(MARKER)?.[1].trim();
  let text = line.replace(MARKER, '').trim();
  if (pos !== 'noun') {
    return marker && text ? { text, note: marker } : { text: line };
  }
  const withNote = (form: Form): Form => (marker && !MARKERS.has(marker) ? { ...form, note: marker } : form);
  if (marker === 'pl') {
    return { text: text.replace(/^(der|die|das)\s+/, ''), plural: true };
  }
  let gender: Gender | undefined;
  const { genders } = LANGUAGES[lang];
  if (lang === 'de') {
    const m = text.match(/^(der|die|das)\s+(.*)$/);
    if (m) {
      gender = ARTICLE_GENDER[m[1]];
      text = m[2];
    }
  } else if (genders === 'cn') {
    gender = marker === 'n' ? 'n' : 'c';
  } else if (genders === 'mfn' && (marker === 'm' || marker === 'f' || marker === 'n')) {
    gender = marker;
  }
  return withNote(gender ? { text, gender } : { text });
}

const slug = (s: string) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Combine a sheet of the user's (header + rows: English, sv, da, nl, de[, category]) with the
 * added translations (header + rows: row number, English, af, nb, is). Row numbers are 1-based
 * data rows, and the English echo must match, so a misaligned file fails loudly.
 */
export function mergeWords(pos: Pos, source: string[][], added: string[][]): Word[] {
  const addedByRow = new Map<number, string[]>();
  for (const r of added.slice(1)) addedByRow.set(Number(r[0]), r);
  const seen = new Map<string, number>();
  return source.slice(1).map((r, i) => {
    const n = i + 1;
    const en = parseEnglish(r[0]);
    const extra = addedByRow.get(n);
    if (!extra) throw new Error(`Row ${n} (${en.text}): added translations missing`);
    if (tidy(extra[1]) !== en.text) {
      throw new Error(`Added row ${n} is "${extra[1]}" but the source row is "${en.text}"`);
    }
    const forms: Partial<Word['forms']> = { en };
    SHEET_LANGUAGES.forEach((lang, c) => (forms[lang] = parseForm(lang, r[c + 1], pos)));
    ADDED_LANGUAGES.forEach((lang, c) => (forms[lang] = parseForm(lang, extra[c + 2], pos)));
    for (const lang of LANGUAGE_CODES) if (!forms[lang]) throw new Error(`Row ${n} lacks ${lang}`);
    const category = r[5]?.trim() || DEFAULT_CATEGORY[pos];
    forms.da = { ...forms.da!, text: modernDanishCase(forms.da!.text, { properName: isProperName(category, en.text) }) };
    const base = `${pos}-${slug(en.text) || `row-${n}`}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return {
      id: count === 1 ? base : `${base}-${count}`,
      pos,
      category,
      forms: forms as Word['forms'],
    };
  });
}
