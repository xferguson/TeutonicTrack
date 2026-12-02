/**
 * The word sheet as Journey content: `data/words/words.json` + `data/words/branches.json` in,
 * one validated `Thread` file per node plus a branch manifest out. Formats: `docs/plans/2026-12-02-word-sheet-content.md`.
 *
 * The functions here are pure; `writeSheetThreads` is the only one that touches the disk.
 * The CLI is `build-sheet-threads.ts`.
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { LangCode, Thread } from '../../src/contracts/content';
import { GENDER_LANGS } from '../../src/lang/genderColours.ts';
import { SHEET_FILE, tagThreads } from './build.mjs';
import type { Branch, Tier } from './prioritize.ts';
import type { Pos, Word } from './wordlist.ts';

export interface ManifestBranch {
  id: string;
  tier: Tier;
  theme: string;
  score: number;
  files: string[];
}
export interface Manifest {
  branches: ManifestBranch[];
}
export interface SheetBuild {
  /** file name to the threads of that node, in Journey order */
  files: Record<string, Thread[]>;
  manifest: Manifest;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** Adverbs are the little words (function tier); everything else is core. */
const tierOf = (pos: Pos): Thread['tier'] => (pos === 'adverb' ? 'function' : 'core');

/** Short names for the part of speech inside ids (`light-adj`); the clue spells it out. */
const POS_ID: Record<Pos, string> = { noun: 'noun', verb: 'verb', adjective: 'adj', adverb: 'adv' };

const theme = (category: string) => category.replace(/_/g, '-');
const tierPrefix = (tier: Tier) => (tier === 'little' ? 'function' : 'core');

/** `<tier>-<theme>-<NN>.json` for the node at `index` (0-based) of a branch. */
export function nodeFileName(tier: Tier, category: string, index: number): string {
  if (index >= 99) throw new Error(`Branch "${category}" has more than 99 nodes; <NN> in node file names is two digits`);
  return `${tierPrefix(tier)}-${theme(category)}-${String(index + 1).padStart(2, '0')}.json`;
}

interface Label {
  /** the English clue, `forms.en` */
  clue: string;
  /** what the id is slugged from */
  idText: string;
}

/**
 * Give each word a clue no other word has. English words shared by several sheet words are told apart,
 * in turn, by the sheet's bracketed sense, then the part of speech, then (as a last resort, sheet order) a number.
 */
function labels(words: Word[]): Label[] {
  const out: Label[] = words.map((w) => ({ clue: w.forms.en.text, idText: w.forms.en.text }));
  const groups = () => {
    const by = new Map<string, number[]>();
    out.forEach((l, i) => by.set(l.clue.toLowerCase(), [...(by.get(l.clue.toLowerCase()) ?? []), i]));
    return [...by.values()].filter((g) => g.length > 1);
  };
  for (const g of groups())
    for (const i of g) {
      const sense = words[i]!.forms.en.gloss;
      if (sense) out[i] = { clue: `${out[i]!.clue} (${sense})`, idText: `${out[i]!.idText} ${sense}` };
    }
  for (const g of groups().filter((g) => new Set(g.map((i) => words[i]!.pos)).size > 1))
    for (const i of g) out[i] = { clue: `${out[i]!.clue} (${words[i]!.pos})`, idText: `${out[i]!.idText} ${POS_ID[words[i]!.pos]}` };
  for (const g of groups())
    g.slice(1).forEach((i, n) => (out[i] = { clue: `${out[i]!.clue} (${n + 2})`, idText: `${out[i]!.idText} ${n + 2}` }));
  return out;
}

/** The meaning of a sheet word or sample thread, for deciding whether they are the same: English without "to", German without article. */
const meaning = (en: string, de: string | undefined) =>
  `${en.trim().toLowerCase().replace(/^to /, '')}|${(de ?? '').trim().toLowerCase().replace(/^(der|die|das|ein|eine) /, '')}`;

/** Sheet word index to the id of the sample thread that means the same, where exactly one does and it is unambiguous. */
function sampleIds(words: Word[], sample: Thread[]): Map<number, string> {
  const wordsBy = new Map<string, number[]>();
  words.forEach((w, i) => {
    const k = meaning(w.forms.en.text, w.forms.de?.text);
    wordsBy.set(k, [...(wordsBy.get(k) ?? []), i]);
  });
  const samplesBy = new Map<string, string[]>();
  for (const s of sample) {
    const k = meaning(s.forms.en, s.forms.de);
    samplesBy.set(k, [...(samplesBy.get(k) ?? []), s.id]);
  }
  const out = new Map<number, string>();
  for (const [k, ids] of samplesBy) {
    const at = wordsBy.get(k);
    if (ids.length === 1 && at?.length === 1) out.set(at[0]!, ids[0]!);
  }
  return out;
}

/**
 * The gender of each form that has one to show: the sheet's gender, or `pl` for a plural-only form.
 * Languages without grammatical gender (English, Afrikaans) are left out. Undefined when no form has one.
 */
function genderOf(word: Word): Thread['gender'] {
  const out: NonNullable<Thread['gender']> = {};
  for (const [lang, form] of Object.entries(word.forms) as [LangCode, Word['forms'][LangCode]][]) {
    if (GENDER_LANGS[lang] === undefined) continue;
    const gender = form.plural ? 'pl' : form.gender;
    if (gender !== undefined) out[lang] = gender;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Every sheet word as a tagged `Thread`, keyed by the word's id. Notes are not carried over.
 * Throws if two threads would get the same id.
 * @param sample the sample threads; a sheet word that means the same keeps the sample's id so learners' cards survive
 */
export function wordsToThreads(words: Word[], sample: Thread[]): Map<string, Thread> {
  const clues = labels(words);
  const reused = sampleIds(words, sample);
  const ids = words.map((_w, i) => reused.get(i) ?? slug(clues[i]!.idText));
  const owner = new Map<string, string>();
  words.forEach((w, i) => {
    const id = ids[i]!;
    if (id === '') throw new Error(`Cannot make a thread id from "${w.forms.en.text}" (word "${w.id}")`);
    const prior = owner.get(id);
    if (prior !== undefined) throw new Error(`Thread id "${id}" would be used by both "${prior}" and "${w.id}"`);
    owner.set(id, w.id);
  });
  const plain: Thread[] = words.map((w, i) => ({
    id: ids[i]!,
    tier: tierOf(w.pos),
    gloss: clues[i]!.clue,
    forms: Object.fromEntries(Object.entries(w.forms).map(([lang, f]) => [lang, f.text])) as Thread['forms'],
  }));
  // tag on the bare English word, then show the clue (which may carry a sense) as `forms.en`
  const tagged = tagThreads(plain).map((t, i) => {
    const gender = genderOf(words[i]!);
    return { ...t, forms: { ...t.forms, en: clues[i]!.clue }, ...(gender ? { gender } : {}) };
  });
  return new Map(words.map((w, i) => [w.id, tagged[i]!]));
}

/**
 * Words plus branches to node files and the branch manifest. Every word must sit in exactly one node, and the
 * whole set must pass `validate` (which throws naming the offending thread), or nothing is returned.
 */
export function buildSheetThreads(opts: {
  words: Word[];
  branches: Branch[];
  sample: Thread[];
  validate: (threads: unknown) => Thread[];
}): SheetBuild {
  const threads = wordsToThreads(opts.words, opts.sample);
  const placed = new Set<string>();
  const files: Record<string, Thread[]> = {};
  const manifest: Manifest = { branches: [] };
  for (const b of opts.branches) {
    const names: string[] = [];
    b.nodes.forEach((node, i) => {
      const name = nodeFileName(b.tier, b.category, i);
      files[name] = node.wordIds.map((id) => {
        const t = threads.get(id);
        if (!t) throw new Error(`Node "${node.id}" names word "${id}", which is not in the word list`);
        if (placed.has(id)) throw new Error(`Word "${id}" is in more than one node`);
        placed.add(id);
        return t;
      });
      names.push(name);
    });
    manifest.branches.push({ id: `${tierPrefix(b.tier)}-${theme(b.category)}`, tier: b.tier, theme: theme(b.category), score: b.score, files: names });
  }
  const missing = [...threads.keys()].filter((id) => !placed.has(id));
  if (missing.length > 0) throw new Error(`${missing.length} words are in no node, starting with "${missing[0]}"`);
  opts.validate(Object.values(files).flat());
  return { files, manifest };
}

const json = (v: unknown) => `${JSON.stringify(v, null, 2)}\n`;

/** Write the node files and the manifest, first removing node files of an earlier run (other files are left alone). */
export function writeSheetThreads(build: SheetBuild, threadsDir: string, manifestFile: string): void {
  mkdirSync(threadsDir, { recursive: true });
  for (const name of readdirSync(threadsDir)) if (SHEET_FILE.test(name)) rmSync(join(threadsDir, name));
  for (const [name, threads] of Object.entries(build.files)) writeFileSync(join(threadsDir, name), json(threads));
  mkdirSync(dirname(manifestFile), { recursive: true });
  writeFileSync(manifestFile, json(build.manifest));
}
