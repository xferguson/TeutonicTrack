import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Thread } from '../../src/contracts/content';
import { validateThreads } from '../../src/content/validate';
import type { Branch } from './prioritize';
import { buildSheetThreads, nodeFileName, wordsToThreads, writeSheetThreads } from './sheet-threads';
import type { Pos, Word } from './wordlist';

const word = (id: string, pos: Pos, en: string, de: string, sense?: string): Word =>
  ({
    id,
    pos,
    category: 'general',
    forms: {
      en: { text: en, ...(sense ? { gloss: sense } : {}) },
      de: { text: de, gender: 'n', note: 'dropped' },
      nl: { text: en },
    },
  }) as unknown as Word;

const sample = (id: string, en: string, de: string): Thread => ({ id, tier: 'core', gloss: en, forms: { en, de } });

const get = (threads: Map<string, Thread>, id: string) => threads.get(id)!;

describe('wordsToThreads: shape', () => {
  it('makes a core thread from a noun, keeping only the text of each form', () => {
    const t = get(wordsToThreads([word('noun-house', 'noun', 'house', 'Haus')], []), 'noun-house');
    expect(t).toMatchObject({ id: 'house', tier: 'core', gloss: 'house', forms: { en: 'house', de: 'Haus', nl: 'house' } });
    expect(JSON.stringify(t)).not.toContain('dropped');
  });

  it('makes adverbs function-tier and verbs and adjectives core', () => {
    const m = wordsToThreads(
      [word('adverb-not', 'adverb', 'not', 'nicht'), word('verb-to-go', 'verb', 'to go', 'gehen'), word('adjective-big', 'adjective', 'big', 'gross')],
      [],
    );
    expect([get(m, 'adverb-not').tier, get(m, 'verb-to-go').tier, get(m, 'adjective-big').tier]).toEqual(['function', 'core', 'core']);
  });

  it('slugs the English word, keeping "to" and joining words', () => {
    const m = wordsToThreads(
      [word('verb-to-see', 'verb', 'to see', 'sehen'), word('adverb-at-home', 'adverb', 'at home', 'zu Hause'), word('x', 'noun', "chemist's shop", 'Apotheke')],
      [],
    );
    expect([get(m, 'verb-to-see').id, get(m, 'adverb-at-home').id, get(m, 'x').id]).toEqual(['to-see', 'at-home', 'chemist-s-shop']);
  });
});

describe('wordsToThreads: shared English words', () => {
  it('adds the sheet sense to the clue and the id, and spells it out in the gloss', () => {
    const m = wordsToThreads([word('noun-bank', 'noun', 'bank', 'Ufer', 'of river'), word('noun-bank-2', 'noun', 'bank', 'Bank')], []);
    expect(get(m, 'noun-bank')).toMatchObject({ id: 'bank-of-river', gloss: 'bank (of river)', forms: { en: 'bank (of river)' } });
    expect(get(m, 'noun-bank-2')).toMatchObject({ id: 'bank', forms: { en: 'bank' } });
  });

  it('leaves a sense off a word whose English is not shared', () => {
    const m = wordsToThreads([word('adverb-down', 'adverb', 'down', 'hinab', 'wards')], []);
    expect(get(m, 'adverb-down').forms.en).toBe('down');
  });

  it('suffixes the id and clue with the part of speech when nothing else tells words apart', () => {
    const m = wordsToThreads([word('noun-light', 'noun', 'light', 'Licht'), word('adjective-light', 'adjective', 'light', 'hell')], []);
    expect(get(m, 'noun-light')).toMatchObject({ id: 'light-noun', forms: { en: 'light (noun)' } });
    expect(get(m, 'adjective-light')).toMatchObject({ id: 'light-adj', forms: { en: 'light (adjective)' } });
  });

  it('numbers twins the sheet gives no way to tell apart, in sheet order', () => {
    const m = wordsToThreads([word('noun-glass', 'noun', 'glass', 'Glas'), word('noun-glass-2', 'noun', 'glass', 'Glas')], []);
    expect(get(m, 'noun-glass')).toMatchObject({ id: 'glass', forms: { en: 'glass' } });
    expect(get(m, 'noun-glass-2')).toMatchObject({ id: 'glass-2', forms: { en: 'glass (2)' } });
  });

  it('gives every thread a distinct id and a distinct clue', () => {
    const m = wordsToThreads(
      [word('a', 'noun', 'copy', 'x', 'of a book'), word('b', 'noun', 'copy', 'y', 'of a form'), word('c', 'noun', 'Copy', 'z'), word('d', 'verb', 'copy', 'w')],
      [],
    );
    const threads = [...m.values()];
    expect(new Set(threads.map((t) => t.id)).size).toBe(4);
    expect(() => validateThreads(threads)).not.toThrow();
  });
});

describe('wordsToThreads: sample ids survive', () => {
  it('reuses a sample thread id for the same meaning, ignoring "to", case and articles', () => {
    const m = wordsToThreads(
      [word('verb-to-come', 'verb', 'to come', 'kommen'), word('noun-house', 'noun', 'house', 'das Haus')],
      [sample('come', 'come', 'kommen'), sample('house-x', 'House', 'Haus')],
    );
    expect([get(m, 'verb-to-come').id, get(m, 'noun-house').id]).toEqual(['come', 'house-x']);
  });

  it('does not reuse an id when the German differs (a different meaning)', () => {
    const m = wordsToThreads([word('noun-spring', 'noun', 'spring', 'Frühling')], [sample('spring-source', 'spring', 'Quelle')]);
    expect(get(m, 'noun-spring').id).toBe('spring');
  });

  it('does not reuse an id that fits two sheet words', () => {
    const m = wordsToThreads([word('a', 'noun', 'seat', 'Platz'), word('b', 'noun', 'seat', 'Platz')], [sample('seat-x', 'seat', 'Platz')]);
    expect(get(m, 'a').id).toBe('seat');
  });

  it('fails loudly when a reused id would clash with a generated one', () => {
    expect(() =>
      wordsToThreads([word('a', 'noun', 'ship', 'Schiff'), word('b', 'noun', 'boat', 'Boot')], [sample('boat', 'ship', 'Schiff')]),
    ).toThrow(/boat/);
  });
});

describe('wordsToThreads: sound rules', () => {
  it('tags rules with the pipeline tagger', () => {
    const water = { id: 'noun-water', pos: 'noun', category: 'g', forms: { en: { text: 'water' }, de: { text: 'Wasser' } } } as unknown as Word;
    expect(get(wordsToThreads([water], []), 'noun-water').rules?.de?.length).toBeGreaterThan(0);
  });
});

const branch = (id: string, tier: 'little' | 'core', category: string, nodes: string[][]): Branch => ({
  id,
  tier,
  category,
  score: 5.5,
  nodes: nodes.map((wordIds, i) => ({ id: `${id}-${i + 1}`, wordIds, score: 1 })),
});

describe('nodeFileName', () => {
  it('is <tier>-<theme>-<NN> with function for little words and underscores turned into hyphens', () => {
    expect(nodeFileName('little', 'time', 0)).toBe('function-time-01.json');
    expect(nodeFileName('core', 'climate_scenery', 11)).toBe('core-climate-scenery-12.json');
  });

  it('fails loudly past 99 nodes, which the two-digit name (and the build.mjs guard) cannot hold', () => {
    expect(nodeFileName('core', 'verbs', 98)).toBe('core-verbs-99.json');
    expect(() => nodeFileName('core', 'verbs', 99)).toThrow(/99 nodes/);
  });
});

describe('buildSheetThreads', () => {
  const words = [word('adverb-now', 'adverb', 'now', 'jetzt'), word('adverb-then', 'adverb', 'then', 'dann'), word('noun-house', 'noun', 'house', 'Haus')];
  const branches = [branch('little-time', 'little', 'time', [['adverb-now'], ['adverb-then']]), branch('core-general', 'core', 'general', [['noun-house']])];
  const build = (w: Word[], b: Branch[]) => buildSheetThreads({ words: w, branches: b, sample: [], validate: validateThreads });

  it('writes one file per node and a manifest listing each file once, in branch order', () => {
    const { files, manifest } = build(words, branches);
    expect(Object.keys(files)).toEqual(['function-time-01.json', 'function-time-02.json', 'core-general-01.json']);
    expect(files['function-time-02.json']!.map((t) => t.id)).toEqual(['then']);
    expect(manifest).toEqual({
      branches: [
        { id: 'function-time', tier: 'little', theme: 'time', score: 5.5, files: ['function-time-01.json', 'function-time-02.json'] },
        { id: 'core-general', tier: 'core', theme: 'general', score: 5.5, files: ['core-general-01.json'] },
      ],
    });
  });

  it('fails when a node names a word the list does not have', () => {
    expect(() => build(words, [branch('b', 'core', 'g', [['noun-nope']])])).toThrow(/noun-nope/);
  });

  it('fails when a word is in no node, or in two', () => {
    expect(() => build(words, [branches[0]!])).toThrow(/noun-house/);
    expect(() => build(words, [...branches, branch('core-x', 'core', 'x', [['noun-house']])])).toThrow(/noun-house/);
  });

  it('fails with the validator’s message when a thread is invalid', () => {
    const blank = [{ ...word('a', 'noun', 'x', 'q'), forms: { en: { text: ' ' } } } as unknown as Word];
    expect(() => build(blank, [branch('core-g', 'core', 'g', [['a']])])).toThrow(/Invalid content|Cannot make/);
  });
});

describe('writeSheetThreads', () => {
  const words = [word('adverb-now', 'adverb', 'now', 'jetzt'), word('noun-house', 'noun', 'house', 'Haus')];
  const branches = [branch('little-time', 'little', 'time', [['adverb-now']]), branch('core-general', 'core', 'general', [['noun-house']])];
  const run = (w = words, b = branches, dir = mkdtempSync(join(tmpdir(), 'tt-w1-'))) => {
    const built = buildSheetThreads({ words: w, branches: b, sample: [], validate: validateThreads });
    writeSheetThreads(built, join(dir, 'threads'), join(dir, 'journey', 'branches.json'));
    return dir;
  };
  const snapshot = (dir: string) =>
    [...readdirSync(join(dir, 'threads')).sort().map((n) => readFileSync(join(dir, 'threads', n), 'utf8')), readFileSync(join(dir, 'journey', 'branches.json'), 'utf8')].join('\n--\n');

  it('is byte-identical on a rerun and ends files with a newline', () => {
    const a = run();
    expect(snapshot(run())).toBe(snapshot(a));
    expect(snapshot(a).endsWith('\n')).toBe(true);
  });

  it("removes only the sheet's own stale node files", () => {
    const dir = run();
    run([words[1]!], [branches[1]!], dir);
    expect(readdirSync(join(dir, 'threads'))).toEqual(['core-general-01.json']);
  });
});

describe('the real sheet (data/words, data/threads, data/journey)', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
  const read = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8'));
  const words: Word[] = read('data/words/words.json');
  const branches: Branch[] = read('data/words/branches.json');
  const samples: Thread[] = read('data/sample/threads.json');
  const built = () => buildSheetThreads({ words, branches, sample: samples, validate: validateThreads });

  it('builds every word into one valid set with unique ids and clues', () => {
    const all = Object.values(built().files).flat();
    expect(all).toHaveLength(words.length);
    expect(() => validateThreads(all)).not.toThrow();
  });

  it('keeps the id of every sample thread whose meaning the sheet has', () => {
    const ids = new Set(Object.values(built().files).flat().map((t) => t.id));
    for (const id of ['come', 'drink', 'give', 'house', 'water', 'book', 'hand', 'mother', 'father', 'ship', 'green', 'sun', 'not']) expect(ids).toContain(id);
  });

  it('lists each node file exactly once in the manifest, in D5 branch order', () => {
    const { files, manifest } = built();
    expect(manifest.branches).toHaveLength(branches.length);
    const listed = manifest.branches.flatMap((b) => b.files);
    expect(listed).toEqual(Object.keys(files));
    expect(new Set(listed).size).toBe(listed.length);
  });

  it('matches the committed data/threads and data/journey/branches.json (rerun the CLI if this fails)', () => {
    const { files, manifest } = built();
    const onDisk = readdirSync(join(root, 'data/threads')).filter((n) => n.endsWith('.json')).sort();
    expect(onDisk).toEqual(Object.keys(files).sort());
    for (const [name, threads] of Object.entries(files)) expect(read(`data/threads/${name}`)).toEqual(threads);
    expect(read('data/journey/branches.json')).toEqual(manifest);
  });
});
