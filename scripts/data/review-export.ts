// Usage:
//   node scripts/data/review-export.ts export             writes data/review/<lang>.csv for each drafted language
//   node scripts/data/review-export.ts convert [files...] prints the corrections overlay (default: data/review/*.csv)
// Reviewers fill in `correction` (and optionally `note`); `convert` turns the filled rows into
// `sheet,row,lang,value,note`, the format of data/source/corrections.csv.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ADDED_LANGUAGES, LANGUAGE_CODES, type LanguageCode } from './languages.ts';
import { parseCsv, type Form, type Pos, type Word } from './wordlist.ts';

export const REVIEW_HEADER = ['sheet', 'row', 'english', 'draft', 'correction', 'note'];
export const OVERLAY_HEADER = ['sheet', 'row', 'lang', 'value', 'note'];

/** Sheet names in loader order; a word's row is its 1-based place among words of its part of speech. */
const SHEET_OF: Record<Pos, string> = { adverb: 'adverbs', noun: 'nouns', verb: 'verbs', adjective: 'adjectives' };
const SHEET_ORDER = ['adverbs', 'nouns', 'verbs', 'adjectives'];

/** Themes where a wrong draft is most likely, most doubtful first. */
const TECHNICAL_THEMES = ['motor_and_bicycle', 'train', 'ship', 'tools'];

type Frequency = Record<string, Partial<Record<LanguageCode, number>>>;
export interface ReviewRow {
  sheet: string;
  row: number;
  english: string;
  draft: string;
  correction: string;
  note: string;
}

const ARTICLE = { m: 'der', f: 'die', n: 'das' } as const;

/** Write a form the way the sheets do: German with its article, others with a bracketed marker. */
export function renderDraft(lang: LanguageCode, form: Form): string {
  if (form.plural) return `${form.text} (pl)`;
  if (lang === 'de' && form.gender && form.gender !== 'c') return `${ARTICLE[form.gender]} ${form.text}`;
  if (lang !== 'de' && form.gender && form.gender !== 'c') return `${form.text} (${form.gender})`;
  return form.text;
}

const csvCell = (c: string) => (/[",\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c);
export const toCsv = (rows: (string | number)[][]): string => rows.map((r) => r.map((c) => csvCell(String(c))).join(',') + '\n').join('');

/** Review rows for one language, ranked by doubt. Deterministic: ties fall back to sheet and row. */
export function reviewRows(words: Word[], frequency: Frequency, lang: LanguageCode): ReviewRow[] {
  const counts: Record<string, number> = {};
  const ranked = words.map((w) => {
    const sheet = SHEET_OF[w.pos];
    counts[sheet] = (counts[sheet] ?? 0) + 1;
    const freq = frequency[w.id]?.[lang];
    const tech = TECHNICAL_THEMES.indexOf(w.category);
    const group = tech >= 0 ? 0 : freq === undefined ? 1 : 2;
    const { text, gloss } = w.forms.en;
    const row: ReviewRow = {
      sheet,
      row: counts[sheet],
      english: gloss ? `${text} (${gloss})` : text,
      draft: renderDraft(lang, w.forms[lang]),
      correction: '',
      note: '',
    };
    return { row, group, tech, freq: freq ?? 0 };
  });
  const sheetIdx = (s: string) => SHEET_ORDER.indexOf(s);
  ranked.sort(
    (a, b) =>
      a.group - b.group ||
      a.tech - b.tech ||
      a.freq - b.freq ||
      sheetIdx(a.row.sheet) - sheetIdx(b.row.sheet) ||
      a.row.row - b.row.row,
  );
  return ranked.map((r) => r.row);
}

export function exportReview(words: Word[], frequency: Frequency, lang: LanguageCode): string {
  return toCsv([REVIEW_HEADER, ...reviewRows(words, frequency, lang).map((r) => REVIEW_HEADER.map((k) => r[k as keyof ReviewRow]))]);
}

/** Turn filled-in review sheets into the corrections overlay. Blank corrections are skipped. */
export function convertReviews(files: { lang: string; csv: string }[]): string {
  const out: { sheet: string; row: number; lang: string; value: string; note: string }[] = [];
  for (const { lang, csv } of files) {
    if (!LANGUAGE_CODES.includes(lang as LanguageCode)) throw new Error(`Unknown language "${lang}"`);
    const [header, ...rows] = parseCsv(csv).filter((r) => r.some((c) => c.trim() !== ''));
    if (header?.join(',') !== REVIEW_HEADER.join(',')) throw new Error(`${lang}: header must be ${REVIEW_HEADER.join(',')}`);
    rows.forEach((r, i) => {
      const value = (r[4] ?? '').trim();
      if (!value) return;
      const sheet = (r[0] ?? '').trim();
      const row = Number(r[1]);
      if (!SHEET_ORDER.includes(sheet)) throw new Error(`${lang} line ${i + 2}: unknown sheet "${sheet}"`);
      if (!Number.isInteger(row) || row < 1) throw new Error(`${lang} line ${i + 2}: bad row "${r[1]}"`);
      out.push({ sheet, row, lang, value, note: (r[5] ?? '').trim() });
    });
  }
  const langIdx = (l: string) => LANGUAGE_CODES.indexOf(l as LanguageCode);
  out.sort((a, b) => SHEET_ORDER.indexOf(a.sheet) - SHEET_ORDER.indexOf(b.sheet) || a.row - b.row || langIdx(a.lang) - langIdx(b.lang));
  return toCsv([OVERLAY_HEADER, ...out.map((o) => [o.sheet, o.row, o.lang, o.value, o.note])]);
}

function main(args: string[]) {
  const [cmd, ...files] = args;
  if (cmd === 'export') {
    const words = JSON.parse(readFileSync('data/words/words.json', 'utf8')) as Word[];
    const frequency = JSON.parse(readFileSync('data/words/frequency.json', 'utf8')) as Frequency;
    mkdirSync('data/review', { recursive: true });
    for (const lang of ADDED_LANGUAGES) writeFileSync(`data/review/${lang}.csv`, exportReview(words, frequency, lang));
    console.log(`wrote ${words.length} rows each to data/review/{${ADDED_LANGUAGES.join(',')}}.csv`);
  } else if (cmd === 'convert') {
    const paths = files.length ? files : readdirSync('data/review').filter((f) => f.endsWith('.csv')).map((f) => join('data/review', f));
    process.stdout.write(convertReviews(paths.map((p) => ({ lang: basename(p, '.csv'), csv: readFileSync(p, 'utf8') }))));
  } else {
    console.error('Usage: node scripts/data/review-export.ts export | convert [files...]');
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
