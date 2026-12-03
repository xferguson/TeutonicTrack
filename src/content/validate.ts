import type { Gender, LangCode, Thread, ThreadTier } from '../contracts/content';
import { GENDER_LANGS } from '../lang/genderColours';
import { LANGUAGES, language } from '../lang/languages';

/** Every tier, keyed so the compiler flags a tier added to the contract but not here. */
const TIER_SET: Record<ThreadTier, true> = { function: true, core: true, drift: true, compound: true, affix: true };
const TIERS = Object.keys(TIER_SET);
const LANG_CODES = new Set<string>(LANGUAGES.map((l) => l.code));
/** Every Thread field, keyed so the compiler flags a field added to the contract but not here. */
const THREAD_KEY_SET: Record<keyof Thread, true> = { id: true, tier: true, gloss: true, forms: true, rules: true, gender: true, why: true };
const THREAD_KEYS = new Set<string>(Object.keys(THREAD_KEY_SET));
const SLUG =/^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Fail = (msg: string) => never;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isCleanString = (v: unknown): v is string => typeof v === 'string' && v !== '' && v.trim() === v;

function cleanString(v: unknown, field: string, fail: Fail): string {
  if (!isCleanString(v)) fail(`${field} must be a non-empty trimmed string`);
  return v as string;
}

function langKeyed(v: unknown, field: string, fail: Fail): [LangCode, unknown][] {
  if (!isRecord(v)) fail(`${field} must be an object keyed by language code`);
  const entries = Object.entries(v as Record<string, unknown>);
  for (const [lang] of entries) if (!LANG_CODES.has(lang)) fail(`${field}.${lang}: unknown language "${lang}"`);
  return entries as [LangCode, unknown][];
}

function validateThread(raw: unknown, index: number): Thread {
  const fail: Fail = (msg) => {
    const id = isRecord(raw) && typeof raw.id === 'string' && raw.id !== '' ? ` ("${raw.id}")` : '';
    throw new Error(`Invalid content: thread #${index}${id}: ${msg}`);
  };
  if (!isRecord(raw)) return fail('expected an object');
  for (const key of Object.keys(raw))
    if (!THREAD_KEYS.has(key)) fail(`unknown key "${key}" (expected ${[...THREAD_KEYS].join(', ')})`);

  const id = cleanString(raw.id, 'id', fail);
  if (!SLUG.test(id)) fail('id must be a kebab-case slug (lowercase letters, digits and hyphens)');

  if (raw.tier === undefined) fail(`tier is missing; expected one of ${TIERS.join(', ')}`);
  if (typeof raw.tier !== 'string' || !TIERS.includes(raw.tier))
    fail(`tier ${JSON.stringify(raw.tier)} is not one of ${TIERS.join(', ')}`);
  const tier = raw.tier as ThreadTier;

  const gloss = cleanString(raw.gloss, 'gloss', fail);

  const forms: Partial<Record<LangCode, string>> = {};
  for (const [lang, form] of langKeyed(raw.forms, 'forms', fail)) forms[lang] = cleanString(form, `forms.${lang}`, fail);
  if (forms.en === undefined) fail('forms.en is required (English is the anchor)');

  const thread: Thread = { id, tier, gloss, forms: forms as Thread['forms'] };

  if (raw.rules !== undefined) {
    const rules: Partial<Record<LangCode, string[]>> = {};
    for (const [lang, ids] of langKeyed(raw.rules, 'rules', fail)) {
      if (!Array.isArray(ids)) fail(`rules.${lang} must be an array of rule ids`);
      rules[lang] = (ids as unknown[]).map((r, i) => cleanString(r, `rules.${lang}[${i}]`, fail));
    }
    thread.rules = rules;
  }

  if (raw.gender !== undefined) {
    const gender: Partial<Record<LangCode, Gender>> = {};
    for (const [lang, value] of langKeyed(raw.gender, 'gender', fail)) {
      const allowed = GENDER_LANGS[lang];
      if (allowed === undefined) fail(`gender.${lang}: ${language(lang).name} has no grammatical gender`);
      if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value))
        fail(`gender.${lang}: ${JSON.stringify(value)} is not one of ${allowed!.join(', ')}`);
      gender[lang] = value as Gender;
    }
    thread.gender = gender;
  }

  if (raw.why !== undefined) thread.why = cleanString(raw.why, 'why', fail);

  return thread;
}

/**
 * Validate untrusted JSON into threads at the content boundary.
 * Throws an Error naming the offending thread and field; returns fresh objects on success.
 */
export function validateThreads(input: unknown): Thread[] {
  if (!Array.isArray(input)) throw new Error('Invalid content: expected an array of threads');
  // the Loom always shows a round, so it needs at least one thread
  if (input.length === 0) throw new Error('Invalid content: expected at least one thread, got an empty array');
  const byId = new Map<string, number>();
  // the English clue identifies the round, so it must be unique too
  const byClue = new Map<string, { index: number; id: string }>();
  return input.map((raw, index) => {
    const thread = validateThread(raw, index);
    const where = `Invalid content: thread #${index} ("${thread.id}")`;
    const prior = byId.get(thread.id);
    if (prior !== undefined) throw new Error(`${where}: duplicate id, first used by thread #${prior}`);
    byId.set(thread.id, index);
    const clue = thread.forms.en.toLowerCase();
    const same = byClue.get(clue);
    if (same)
      throw new Error(
        `${where}: forms.en "${thread.forms.en}" duplicates the English clue of thread #${same.index} ("${same.id}")`,
      );
    byClue.set(clue, { index, id: thread.id });
    return thread;
  });
}
