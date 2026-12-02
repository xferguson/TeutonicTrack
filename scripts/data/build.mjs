/**
 * Output stage of the data pipeline (D4): draft threads in, validated `data/threads/*.json` out.
 *
 * Pure steps (no I/O; the validator and rule catalogue are passed in so tests can swap them):
 *   draft cognates + function words -> Thread[] -> tag sound rules -> apply overrides -> validate -> split into files.
 * The CLI at the bottom does the file I/O; see `scripts/data/README.md`-style notes in the PR and `data/threads/README.md`.
 *
 * @typedef {import('../../src/contracts/content').Thread} Thread
 * @typedef {import('./cognates/group.mjs').Thread} DraftThread
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { register } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildThreads, withCognates } from './cognates/group.mjs';
import { loadEntries } from './cognates/load.mjs';
import { buildFunctionThreads } from './function-words/build.mjs';
import { loadFunctionEntries } from './function-words/load.mjs';
import { parseFrequencyList } from './sources/frequency.mjs';
import { SOURCE_LANGS } from './sources/urls.mjs';
import { loadCatalogue } from './rules/catalogue.mjs';
import { tagRules } from './rules/tag-rules.mjs';

/** @param {string} s */
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * One D2 draft cognate thread as a core `Thread`: the English word plus, per language, its first
 * cognate (non-divergent) form. Languages with only divergent forms are left out.
 * @param {DraftThread} draft
 * @returns {Thread}
 */
export function toThread(draft) {
  const id = slug(draft.id);
  if (id === '') throw new Error(`Cannot make a thread id from "${draft.id}" (word "${draft.word}")`);
  /** @type {Record<string, string>} */
  const forms = { en: draft.word };
  for (const [lang, candidates] of Object.entries(draft.forms)) {
    const cognate = candidates.find((f) => !f.divergent);
    if (cognate) forms[lang] = cognate.word;
  }
  return { id, tier: 'core', gloss: draft.gloss ?? draft.word, forms: /** @type {Thread['forms']} */ (forms) };
}

/**
 * Tag each non-English form with the sound rules it shows (`rules[lang]`). Returns new threads;
 * `rules` is left off when nothing fires. Existing `rules` on the input are replaced.
 * @param {Thread[]} threads
 * @param {import('./rules/schema.mjs').Catalogue} [catalogue] defaults to the shipped catalogue
 * @returns {Thread[]}
 */
export function tagThreads(threads, catalogue) {
  return threads.map((thread) => {
    const { rules: _old, ...rest } = thread;
    /** @type {Record<string, string[]>} */
    const rules = {};
    for (const [lang, form] of Object.entries(thread.forms)) {
      if (lang === 'en') continue;
      const ids = tagRules(thread.forms.en, form, lang, catalogue);
      if (ids.length > 0) rules[lang] = ids;
    }
    return Object.keys(rules).length > 0 ? { ...rest, rules } : rest;
  });
}

export const NODE_SIZE = 12;

/** A cognate must show in at least this many target languages for a thread to be taught. */
const MIN_COGNATE_LANGUAGES = 2;

/**
 * The whole run: read the source cache and overrides, build, validate, then write.
 * Nothing is written unless everything validates. Never touches the network.
 * @param {object} opts
 * @param {string} opts.cacheDir D2's download cache (`scripts/data/sources/cli.mjs`)
 * @param {string} opts.outDir
 * @param {string} opts.overridesFile
 * @param {(threads: unknown) => Thread[]} opts.validate
 */
export async function regenerate({ cacheDir, outDir, overridesFile, validate }) {
  const wanted = SOURCE_LANGS.map((l) => join(cacheDir, `kaikki-${l}.jsonl`));
  const missing = [...wanted, join(cacheDir, 'frequency-en.txt')].filter((f) => !existsSync(f));
  if (missing.length > 0) {
    throw new Error(
      `source cache incomplete (missing ${missing.join(', ')}). Run \`node scripts/data/sources/cli.mjs ${cacheDir}\` first.`,
    );
  }
  const catalogue = loadCatalogue();
  const overrides = parseOverrides(JSON.parse(readFileSync(overridesFile, 'utf8')), catalogue);
  const entries = await loadEntries(Object.fromEntries(SOURCE_LANGS.map((l, i) => [l, wanted[i]])));
  const frequency = parseFrequencyList(readFileSync(join(cacheDir, 'frequency-en.txt'), 'utf8'), 'frequency-en.txt');
  const cognates = withCognates(buildThreads({ entries, frequency }), MIN_COGNATE_LANGUAGES);
  const { bySubclass } = buildFunctionThreads(await loadFunctionEntries(join(cacheDir, 'kaikki-en.jsonl')));
  const { files, report } = assemble({ cognates, functionBySubclass: bySubclass, overrides, validate, catalogue });
  return { files: writeThreadFiles(files, outDir), report };
}

const GENERATED =/^(function|core)-.+\.json$/;
/** Node files written by the word-sheet build (`scripts/data/build-sheet-threads.ts`): `<tier>-<theme>-<NN>.json`. */
export const SHEET_FILE =/^(function|core)-[a-z]+(?:-[a-z]+)*-\d{2}\.json$/;

/**
 * Write the files into `dir`, first removing generated files (`function-*.json`, `core-*.json`, but not the word sheet's node files) from an
 * earlier run so the folder always matches the latest build. Other files are left alone.
 * @param {Record<string, Thread[]>} files
 * @param {string} dir
 * @returns {string[]} the file names written
 */
export function writeThreadFiles(files, dir) {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) if (GENERATED.test(name) && !SHEET_FILE.test(name)) rmSync(join(dir, name));
  for (const [name, threads] of Object.entries(files)) writeFileSync(join(dir, name), `${JSON.stringify(threads, null, 2)}\n`);
  return Object.keys(files);
}

/**
 * Join the function-word and cognate drafts into validated, tagged, overridden, per-node files.
 *
 * Files stand in for Journey nodes until the real map exists: one `function-<subclass>.json` per
 * function subclass (D3's grouping), and `core-NNN.json` nodes of `NODE_SIZE` cognate threads in frequency order.
 * Nothing is returned unless the whole set passes `validate`, which throws naming the offending thread.
 *
 * @param {object} opts
 * @param {DraftThread[]} opts.cognates D2 draft threads, already filtered to those worth teaching
 * @param {Record<string, Thread[]>} opts.functionBySubclass D3 output
 * @param {Record<string, Override>} opts.overrides from `parseOverrides`
 * @param {(threads: unknown) => Thread[]} opts.validate the content boundary (`validateThreads` from `src/content/validate.ts`)
 * @param {import('./rules/schema.mjs').Catalogue} [opts.catalogue]
 * @param {number} [opts.nodeSize]
 */
export function assemble({ cognates, functionBySubclass, overrides, validate, catalogue, nodeSize = NODE_SIZE }) {
  const byRank = [...cognates].sort(
    (a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  /** @type {Map<string, string>} thread id to its function file; absent for core threads */
  const fileOfFunction = new Map();
  /** @type {Thread[]} */
  const candidates = [];
  for (const [subclass, threads] of Object.entries(functionBySubclass)) {
    for (const t of threads) {
      fileOfFunction.set(t.id, `function-${subclass}.json`);
      candidates.push(t);
    }
  }
  for (const d of byRank) candidates.push(toThread(d));

  /** @type {Map<string, string>} */
  const clueOwner = new Map();
  /** @type {Set<string>} */
  const seen = new Set();
  /** @type {Thread[]} */
  const unique = [];
  /** @type {{ dropped: string, keptBy: string, clue: string }[]} */
  const droppedClues = [];
  for (const t of candidates) {
    if (seen.has(t.id)) throw new Error(`Cannot build: duplicate id "${t.id}" (from function words and/or cognates)`);
    seen.add(t.id);
    const clue = t.forms.en.toLowerCase();
    const owner = clueOwner.get(clue);
    if (owner !== undefined) {
      droppedClues.push({ dropped: t.id, keptBy: owner, clue });
      continue;
    }
    clueOwner.set(clue, t.id);
    unique.push(t);
  }

  const final = applyOverrides(tagThreads(unique, catalogue), overrides, catalogue);
  validate(final);

  /** @type {Record<string, Thread[]>} */
  const files = {};
  /** @type {Thread[]} */
  const core = [];
  for (const t of final) {
    const file = fileOfFunction.get(t.id);
    if (file) (files[file] ??= []).push(t);
    else core.push(t);
  }
  for (let i = 0; i * nodeSize < core.length; i++) {
    files[`core-${String(i + 1).padStart(3, '0')}.json`] = core.slice(i * nodeSize, (i + 1) * nodeSize);
  }
  const names = Object.keys(files).sort();
  return {
    files: Object.fromEntries(names.map((n) => [n, /** @type {Thread[]} */ (files[n])])),
    report: {
      droppedClues,
      perFile: Object.fromEntries(names.map((n) => [n, /** @type {Thread[]} */ (files[n]).length])),
      untagged: final.filter((t) => t.rules === undefined).length,
    },
  };
}

/**
 * Hand overrides (`data/overrides.json`), keyed by thread id. Every entry needs a `reason`, so the file reads as a review log.
 * @typedef {object} Override
 * @property {string} reason
 * @property {true} [remove] drop the whole thread (no other change allowed)
 * @property {string} [gloss]
 * @property {string} [why]
 * @property {Record<string, string | null>} [forms] language to corrected form, or null to remove that form
 * @property {Record<string, { add?: string[], remove?: string[] }>} [rules] language to tag edits, applied after tagging
 */

const OVERRIDE_KEYS = ['reason', 'remove', 'gloss', 'why', 'forms', 'rules'];

const isRecord = (/** @type {unknown} */ v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (/** @type {unknown} */ v) => typeof v === 'string' && v.trim() !== '';

/**
 * Validate the overrides file at the boundary. Throws an Error naming the offending thread id.
 * @param {unknown} raw parsed JSON: `{ "overrides": { "<thread id>": Override } }`
 * @param {import('./rules/schema.mjs').Catalogue} [catalogue] known rule ids; defaults to the shipped catalogue
 * @returns {Record<string, Override>}
 */
export function parseOverrides(raw, catalogue = loadCatalogue()) {
  if (!isRecord(raw) || !isRecord(/** @type {any} */ (raw).overrides)) {
    throw new Error('Invalid overrides: expected an object like { "overrides": { "<thread id>": { "reason": "…", … } } }');
  }
  const known = new Set(catalogue.rules.map((r) => r.id));
  /** @type {Record<string, Override>} */
  const out = {};
  for (const [id, entry] of Object.entries(/** @type {any} */ (raw).overrides)) {
    /** @param {string} msg @returns {never} */
    const fail = (msg) => {
      throw new Error(`Invalid override for "${id}": ${msg}`);
    };
    if (!isRecord(entry)) fail('expected an object');
    const o = /** @type {Record<string, any>} */ (entry);
    for (const key of Object.keys(o)) if (!OVERRIDE_KEYS.includes(key)) fail(`unknown key "${key}" (expected ${OVERRIDE_KEYS.join(', ')})`);
    if (!isText(o.reason)) fail('reason must be a non-empty string saying why');
    if (o.remove !== undefined) {
      if (o.remove !== true) fail('remove must be true when present');
      if (Object.keys(o).some((k) => k !== 'reason' && k !== 'remove')) fail('remove cannot be combined with other changes');
    }
    for (const key of ['gloss', 'why']) if (o[key] !== undefined && !isText(o[key])) fail(`${key} must be a non-empty string`);
    if (o.forms !== undefined) {
      if (!isRecord(o.forms)) fail('forms must be an object keyed by language');
      for (const [lang, form] of Object.entries(o.forms)) {
        if (form !== null && !isText(form)) fail(`forms.${lang} must be a non-empty string, or null to remove the form`);
      }
    }
    if (o.rules !== undefined) {
      if (!isRecord(o.rules)) fail('rules must be an object keyed by language');
      for (const [lang, edit] of Object.entries(o.rules)) {
        if (!isRecord(edit)) fail(`rules.${lang} must be an object like { "add": […], "remove": […] }`);
        for (const key of Object.keys(edit)) if (key !== 'add' && key !== 'remove') fail(`rules.${lang}: unknown key "${key}"`);
        for (const key of ['add', 'remove']) {
          const ids = /** @type {any} */ (edit)[key];
          if (ids === undefined) continue;
          if (!Array.isArray(ids)) fail(`rules.${lang}.${key} must be an array of rule ids`);
          for (const rule of ids) if (!known.has(rule)) fail(`rules.${lang}.${key}: unknown rule id "${rule}"`);
        }
      }
    }
    out[id] = /** @type {Override} */ (o);
  }
  return out;
}

/**
 * Apply the overrides last, so a hand fix always beats the pipeline. Returns new threads; the input is untouched.
 * A corrected form is re-tagged before any tag edits. An override for a thread that does not exist throws,
 * so a stale override is noticed rather than silently ignored.
 * @param {Thread[]} threads
 * @param {Record<string, Override>} overrides from `parseOverrides`
 * @param {import('./rules/schema.mjs').Catalogue} [catalogue]
 * @returns {Thread[]}
 */
export function applyOverrides(threads, overrides, catalogue) {
  const ids = new Set(threads.map((t) => t.id));
  for (const id of Object.keys(overrides)) {
    if (!ids.has(id)) throw new Error(`Invalid override for "${id}": no such thread`);
  }
  /** @type {Thread[]} */
  const out = [];
  for (const thread of threads) {
    const o = overrides[thread.id];
    if (!o) {
      out.push(thread);
      continue;
    }
    if (o.remove) continue;
    const forms = { ...thread.forms };
    /** @type {Record<string, string[]>} */
    const rules = { ...thread.rules };
    for (const [lang, form] of Object.entries(o.forms ?? {})) {
      delete rules[lang];
      if (form === null) {
        delete (/** @type {Record<string, string>} */ (forms))[lang];
        continue;
      }
      /** @type {Record<string, string>} */ (forms)[lang] = form;
      if (lang !== 'en') {
        const tagged = tagRules(forms.en, form, lang, catalogue);
        if (tagged.length > 0) rules[lang] = tagged;
      }
    }
    for (const [lang, edit] of Object.entries(o.rules ?? {})) {
      const next = (rules[lang] ?? []).filter((r) => !edit.remove?.includes(r));
      for (const r of edit.add ?? []) if (!next.includes(r)) next.push(r);
      if (next.length > 0) rules[lang] = next;
      else delete rules[lang];
    }
    const { rules: _old, ...rest } = thread;
    out.push({
      ...rest,
      ...(o.gloss !== undefined && { gloss: o.gloss }),
      ...(o.why !== undefined && { why: o.why }),
      forms: /** @type {Thread['forms']} */ (forms),
      ...(Object.keys(rules).length > 0 && { rules }),
    });
  }
  return out;
}

/**
 * Load the app's own validator (`src/content/validate.ts`) from plain Node, so the pipeline and the app
 * share one source of truth. Node strips the types itself; the hook only lets its extensionless imports resolve to `.ts`.
 * @returns {Promise<(threads: unknown) => Thread[]>}
 */
export async function loadAppValidator() {
  const hook = `export async function resolve(s, c, next) {
    try { return await next(s, c); }
    catch (e) { if (e.code === 'ERR_MODULE_NOT_FOUND' && s.startsWith('.') && !/\\.[a-z]+$/.test(s)) return next(s + '.ts', c); throw e; }
  }`;
  register(`data:text/javascript,${encodeURIComponent(hook)}`, import.meta.url);
  const mod = await import(new URL('../../src/content/validate.ts', import.meta.url).href);
  return mod.validateThreads;
}

// Usage: node scripts/data/build.mjs [cacheDir] [outDir] [overridesFile]
//   defaults: data/source-cache, data/threads, data/overrides.json
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cacheDir = 'data/source-cache', outDir = 'data/threads', overridesFile = 'data/overrides.json'] = process.argv.slice(2);
  try {
    const { files, report } = await regenerate({ cacheDir, outDir, overridesFile, validate: await loadAppValidator() });
    for (const [file, n] of Object.entries(report.perFile)) console.log(`${file}\t${n}`);
    console.log(`${files.length} files written to ${outDir}`);
    console.log(`core words dropped, English clue already used: ${report.droppedClues.length}`);
    for (const d of report.droppedClues) console.log(`  ${d.dropped} (clue "${d.clue}" kept by ${d.keptBy})`);
    console.log(`threads with no sound-rule tags: ${report.untagged}`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  }
}
