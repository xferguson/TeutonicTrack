import type { Gender, LangCode } from '../contracts/content';
import type { DriftData, DriftForm, DriftPair, OddItem, OddSet } from '../contracts/drift';
import { genderProblem } from '../lang/genderColours';
import { LANGUAGES } from '../lang/languages';

const LANG_CODES = new Set<string>(LANGUAGES.map((l) => l.code));
const TARGET_CODES = LANGUAGES.map((l) => l.code).filter((c) => c !== 'en');
/** Every field, keyed so the compiler flags one added to the contract but not here. */
const PAIR_KEY_SET: Record<keyof DriftPair, true> = {
  id: true, lang: true, english: true, foreign: true, ancestor: true, choices: true, history: true, source: true, reviewed: true,
};
const ODD_KEY_SET: Record<keyof OddSet, true> = {
  id: true, gloss: true, items: true, odd: true, reason: true, source: true, reviewed: true,
};
const DATA_KEY_SET: Record<keyof DriftData, true> = { pairs: true, oddSets: true };
const FORM_KEYS = new Set(['form', 'meaning', 'gender']);
const ITEM_KEYS = new Set(['lang', 'form', 'gender']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ANCESTOR = /^Proto-(?:West-)?Germanic \*\S+/;
const CHOICE_COUNT = 3;
const ODD_ITEM_COUNT = 4;

type Fail = (msg: string) => never;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCleanString = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.trim() === v;

function str(v: unknown, field: string, fail: Fail): string {
  if (!isCleanString(v)) fail(`${field} must be a non-empty trimmed string`);
  return v as string;
}

function checkKeys(raw: Record<string, unknown>, allowed: ReadonlySet<string>, fail: Fail): void {
  for (const key of Object.keys(raw)) if (!allowed.has(key)) fail(`unknown key "${key}"`);
}

function langIn(v: unknown, allowed: ReadonlySet<string>, field: string, fail: Fail): LangCode {
  if (typeof v !== 'string' || !allowed.has(v)) fail(`${field} ${JSON.stringify(v)} is not one of ${[...allowed].join(', ')}`);
  return v as LangCode;
}

/** `{ gender }` when the entry gives one that `lang` has, `{}` when it gives none; fails on any other value. */
function gender(v: unknown, lang: LangCode, field: string, fail: Fail): Pick<DriftForm, 'gender'> {
  if (v === undefined) return {};
  const problem = genderProblem(lang, v);
  if (problem !== null) fail(`${field}: ${problem}`);
  return { gender: v as Gender };
}

function form(v: unknown, lang: LangCode, field: string, fail: Fail): DriftForm {
  if (!isRecord(v)) return fail(`${field} must be an object with form and meaning`);
  checkKeys(v, FORM_KEYS, (m) => fail(`${field}: ${m}`));
  return {
    form: str(v.form, `${field}.form`, fail),
    meaning: str(v.meaning, `${field}.meaning`, fail),
    ...gender(v.gender, lang, `${field}.gender`, fail),
  };
}

function provenance(raw: Record<string, unknown>, fail: Fail): { source: string; reviewed: boolean } {
  const source = str(raw.source, 'source', fail);
  if (typeof raw.reviewed !== 'boolean') fail('reviewed must be true or false');
  return { source, reviewed: raw.reviewed as boolean };
}

function validatePair(raw: unknown, label: string): DriftPair {
  const fail: Fail = (msg) => {
    throw new Error(`Invalid drift data: ${label}: ${msg}`);
  };
  if (!isRecord(raw)) return fail('expected an object');
  checkKeys(raw, new Set(Object.keys(PAIR_KEY_SET)), fail);

  const id = str(raw.id, 'id', fail);
  if (!SLUG.test(id)) fail('id must be a kebab-case slug (lowercase letters, digits and hyphens)');
  const lang = langIn(raw.lang, new Set(TARGET_CODES), 'lang', fail) as DriftPair['lang'];
  const english = form(raw.english, 'en', 'english', fail);
  const foreign = form(raw.foreign, lang, 'foreign', fail);
  const ancestor = str(raw.ancestor, 'ancestor', fail);
  if (!ANCESTOR.test(ancestor)) fail('ancestor must start with "Proto-Germanic *" or "Proto-West-Germanic *", as in Wiktionary');

  if (!Array.isArray(raw.choices)) return fail('choices must be an array of meanings');
  if (raw.choices.length !== CHOICE_COUNT) fail(`needs exactly ${CHOICE_COUNT} choices, got ${raw.choices.length}`);
  const choices = raw.choices.map((c, i) => str(c, `choices[${i}]`, fail));
  const found = choices.filter((c) => c === foreign.meaning).length;
  if (found !== 1) fail(`choices must include the answer "${foreign.meaning}" exactly once (found ${found})`);
  const seen = new Set<string>();
  for (const c of choices) {
    if (seen.has(c)) fail(`duplicate choice "${c}"`);
    seen.add(c);
  }

  const history = str(raw.history, 'history', fail);
  return { id, lang, english, foreign, ancestor, choices, history, ...provenance(raw, fail) };
}

function validateOddSet(raw: unknown, label: string): OddSet {
  const fail: Fail = (msg) => {
    throw new Error(`Invalid drift data: ${label}: ${msg}`);
  };
  if (!isRecord(raw)) return fail('expected an object');
  checkKeys(raw, new Set(Object.keys(ODD_KEY_SET)), fail);

  const id = str(raw.id, 'id', fail);
  if (!SLUG.test(id)) fail('id must be a kebab-case slug (lowercase letters, digits and hyphens)');
  const gloss = str(raw.gloss, 'gloss', fail);

  if (!Array.isArray(raw.items)) return fail('items must be an array');
  if (raw.items.length !== ODD_ITEM_COUNT) fail(`needs exactly ${ODD_ITEM_COUNT} items, got ${raw.items.length}`);
  const items: OddItem[] = raw.items.map((item, i) => {
    const f: Fail = (m) => fail(`items[${i}]: ${m}`);
    if (!isRecord(item)) return f('expected an object');
    checkKeys(item, ITEM_KEYS, f);
    const lang = langIn(item.lang, LANG_CODES, 'lang', (m) => fail(`items[${i}].${m}`));
    return { lang, form: str(item.form, 'form', (m) => fail(`items[${i}].${m}`)), ...gender(item.gender, lang, `items[${i}].gender`, fail) };
  });
  const langs = new Set<string>();
  for (const { lang } of items) {
    if (langs.has(lang)) fail(`language "${lang}" appears twice; use each language once`);
    langs.add(lang);
  }

  if (typeof raw.odd !== 'string' || raw.odd === '') fail('odd must be the language code of the odd one out');
  if (!langs.has(raw.odd as string)) fail(`odd "${raw.odd}" is not one of the item languages (${[...langs].join(', ')})`);

  const reason = str(raw.reason, 'reason', fail);
  return { id, gloss, items, odd: raw.odd as LangCode, reason, ...provenance(raw, fail) };
}

/**
 * Validate untrusted drift JSON at the content boundary.
 * Throws an Error naming the offending entry and field; returns fresh objects on success.
 */
export function validateDrift(input: unknown): DriftData {
  if (!isRecord(input)) throw new Error('Invalid drift data: expected an object with pairs and oddSets');
  const allowed = new Set(Object.keys(DATA_KEY_SET));
  for (const key of Object.keys(input)) if (!allowed.has(key)) throw new Error(`Invalid drift data: unknown key "${key}"`);
  for (const key of allowed)
    if (!Array.isArray(input[key])) throw new Error(`Invalid drift data: ${key} must be an array`);
  const rawPairs = input.pairs as unknown[];
  const rawSets = input.oddSets as unknown[];
  if (rawPairs.length + rawSets.length === 0) throw new Error('Invalid drift data: expected at least one pair or odd set');

  // ids are shared across both lists, so a reviewer can name any entry unambiguously
  const seen = new Map<string, string>();
  const claim = (raw: unknown, label: string): string => {
    const id = isRecord(raw) && isCleanString(raw.id) ? raw.id : undefined;
    if (id === undefined) return `${label}`;
    const first = seen.get(id);
    if (first !== undefined) throw new Error(`Invalid drift data: ${label} ("${id}"): duplicate id "${id}" (also ${first})`);
    seen.set(id, label);
    return `${label.split(' #')[0]} "${id}"`;
  };

  const pairs = rawPairs.map((raw, i) => validatePair(raw, claim(raw, `pair #${i}`)));
  const oddSets = rawSets.map((raw, i) => validateOddSet(raw, claim(raw, `odd set #${i}`)));
  return { pairs, oddSets };
}
