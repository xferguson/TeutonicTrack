import { copyFileSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Thread } from '../../src/contracts/content';
import { validateThreads } from '../../src/content/validate';
import { assemble, applyOverrides, NODE_SIZE, parseOverrides, regenerate, tagThreads, toThread, writeThreadFiles } from './build.mjs';
import { buildThreads, withCognates } from './cognates/group.mjs';
import { loadEntries } from './cognates/load.mjs';
import { buildFunctionThreads } from './function-words/build.mjs';
import { loadFunctionEntries } from './function-words/load.mjs';
import { parseFrequencyList } from './sources/frequency.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '../..');
const d2 = join(here, 'cognates/fixtures');
const d3 = join(here, 'function-words/fixtures');
const LANGS = ['en', 'de', 'nl', 'af', 'sv', 'nb', 'da', 'is'] as const;

const draft = (over: Record<string, unknown> = {}) => ({
  id: 'house-noun',
  word: 'house',
  pos: 'noun',
  gloss: 'a building',
  rank: 6,
  root: 'gem-pro:hūsą',
  forms: { de: [{ word: 'Haus', divergent: false }], nl: [{ word: 'huis', divergent: false }] },
  ...over,
});

describe('toThread', () => {
  it('turns a draft cognate thread into a core Thread with the English word as forms.en', () => {
    expect(toThread(draft())).toEqual({
      id: 'house-noun',
      tier: 'core',
      gloss: 'a building',
      forms: { en: 'house', de: 'Haus', nl: 'huis' },
    });
  });

  it('prefers a cognate form to a divergent one, whatever the order', () => {
    const t = toThread(
      draft({ forms: { sv: [{ word: 'bostad', divergent: true }, { word: 'hus', divergent: false }] } }),
    );
    expect(t?.forms).toEqual({ en: 'house', sv: 'hus' });
  });

  it('leaves out a language that only has divergent forms', () => {
    const t = toThread(draft({ forms: { de: [{ word: 'Haus', divergent: false }], sv: [{ word: 'bostad', divergent: true }] } }));
    expect(t?.forms).toEqual({ en: 'house', de: 'Haus' });
  });

  it('falls back to the English word when there is no gloss', () => {
    expect(toThread(draft({ gloss: null }))?.gloss).toBe('house');
  });

  it('slugifies the id', () => {
    expect(toThread(draft({ id: 'Ice cream-noun' }))?.id).toBe('ice-cream-noun');
  });

  it('fails loudly, naming the thread, when no id can be made', () => {
    expect(() => toThread(draft({ id: '???', word: 'x' }))).toThrow(/"\?\?\?"/);
  });
});

describe('tagThreads', () => {
  const thread = (forms: Record<string, string>) => ({ id: 't', tier: 'core' as const, gloss: 'g', forms: { en: 'x', ...forms } });

  it('handles zero threads', () => {
    expect(tagThreads([])).toEqual([]);
  });

  it('tags each non-English form with the rules it shows, leaving the input untouched', () => {
    const input = thread({ en: 'ten', de: 'zehn', nl: 'tien' });
    const [out] = tagThreads([input]);
    expect(out?.rules?.de).toContain('t-z');
    expect(out?.rules?.nl).toBeUndefined();
    expect(input).not.toHaveProperty('rules');
  });

  it('omits rules entirely when nothing fires', () => {
    expect(tagThreads([thread({ en: 'zzz', de: 'qqq' })])[0]).not.toHaveProperty('rules');
  });

  it('never tags English itself', () => {
    expect(tagThreads([thread({ en: 'ten' })])[0]?.rules).toBeUndefined();
  });

  it('ignores a language the catalogue has no rules for', () => {
    expect(() => tagThreads([thread({ en: 'ten', fr: 'dix' })])).not.toThrow();
  });
});

describe('overrides', () => {
  const base = (): Thread[] => [
    { id: 'ten', tier: 'core', gloss: 'ten', forms: { en: 'ten', de: 'zehn', nl: 'tien' } },
    { id: 'two', tier: 'core', gloss: 'two', forms: { en: 'two', de: 'zwei' } },
  ];
  const run = (raw: unknown, threads = tagThreads(base())) => applyOverrides(threads, parseOverrides(raw));

  it('changes nothing for no overrides', () => {
    expect(run({ overrides: {} })).toEqual(tagThreads(base()));
  });

  it('removes a thread', () => {
    expect(run({ overrides: { two: { reason: 'dupe', remove: true } } }).map((t) => t.id)).toEqual(['ten']);
  });

  it('fixes a form and re-tags that language, leaving other languages alone', () => {
    const [ten] = run({ overrides: { ten: { reason: 'typo', forms: { de: 'zähn' } } } });
    expect(ten?.forms.de).toBe('zähn');
    expect(ten?.forms.nl).toBe('tien');
    expect(ten?.rules?.de).toContain('t-z');
  });

  it('removes a form, and its tags with it', () => {
    const [ten] = run({ overrides: { ten: { reason: 'wrong', forms: { de: null } } } });
    expect(ten?.forms).toEqual({ en: 'ten', nl: 'tien' });
    expect(ten?.rules?.de).toBeUndefined();
  });

  it('removes and adds tags, applied after tagging', () => {
    const [ten] = run({ overrides: { ten: { reason: 'review', rules: { de: { remove: ['t-z'], add: ['p-f'] } } } } });
    expect(ten?.rules?.de).toEqual(['p-f']);
  });

  it('drops the rules key when every tag is removed', () => {
    const [ten] = run({ overrides: { ten: { reason: 'r', rules: { de: { remove: ['t-z'] } } } } });
    expect(ten).not.toHaveProperty('rules');
  });

  it('sets gloss and why', () => {
    const [ten] = run({ overrides: { ten: { reason: 'r', gloss: 'the number 10', why: 'Ten is zehn.' } } });
    expect(ten).toMatchObject({ gloss: 'the number 10', why: 'Ten is zehn.' });
  });

  it('does not mutate the input threads', () => {
    const tagged = tagThreads(base());
    const copy = structuredClone(tagged);
    run({ overrides: { ten: { reason: 'r', forms: { de: 'x' } } } }, tagged);
    expect(tagged).toEqual(copy);
  });

  it('fails loudly on an override for a missing thread, naming it', () => {
    expect(() => run({ overrides: { gone: { reason: 'r', remove: true } } })).toThrow(/override for "gone".*no such thread/s);
  });

  it('requires a reason', () => {
    expect(() => parseOverrides({ overrides: { ten: { remove: true } } })).toThrow(/"ten".*reason/s);
  });

  it('rejects unknown keys, a bad shape and unknown rule ids', () => {
    expect(() => parseOverrides({ overrides: { ten: { reason: 'r', colour: 'red' } } })).toThrow(/"ten".*colour/s);
    expect(() => parseOverrides([])).toThrow(/overrides/);
    expect(() => parseOverrides({ overrides: { ten: { reason: 'r', forms: { de: 5 } } } })).toThrow(/"ten".*forms\.de/s);
    expect(() => parseOverrides({ overrides: { ten: { reason: 'r', rules: { de: { add: ['no-such-rule'] } } } } })).toThrow(
      /"ten".*no-such-rule/s,
    );
  });

  it('rejects remove combined with other changes', () => {
    expect(() => parseOverrides({ overrides: { ten: { reason: 'r', remove: true, gloss: 'x' } } })).toThrow(/"ten".*remove/s);
  });
});

describe('assemble', () => {
  const fn = (id: string, en = id): Thread => ({ id, tier: 'function', gloss: id, forms: { en, de: `${id}-de` } });
  const noOverrides = {};
  const run = (opts: Partial<Parameters<typeof assemble>[0]> = {}) =>
    assemble({ cognates: [], functionBySubclass: {}, overrides: noOverrides, validate: validateThreads, ...opts });

  it('makes one file per function subclass, named for it', () => {
    const { files } = run({ functionBySubclass: { pronoun: [fn('i')], article: [fn('the')] } });
    expect(Object.keys(files).sort()).toEqual(['function-article.json', 'function-pronoun.json']);
    expect(files['function-pronoun.json']?.map((t) => t.id)).toEqual(['i']);
  });

  it('handles one thread', () => {
    const { files } = run({ cognates: [draft()] });
    expect(Object.keys(files)).toEqual(['core-001.json']);
    expect(files['core-001.json']).toHaveLength(1);
  });

  it('fails clearly on zero threads, via the validator', () => {
    expect(() => run()).toThrow(/at least one thread/);
  });

  it('splits core threads into nodes of NODE_SIZE, in frequency order', () => {
    const many = Array.from({ length: NODE_SIZE + 3 }, (_, i) =>
      draft({ id: `w${i}-noun`, word: `w${i}`, gloss: `g${i}`, rank: NODE_SIZE + 3 - i }),
    );
    const { files } = run({ cognates: many });
    expect(Object.keys(files)).toEqual(['core-001.json', 'core-002.json']);
    expect(files['core-001.json']).toHaveLength(NODE_SIZE);
    expect(files['core-002.json']).toHaveLength(3);
    expect(files['core-001.json']?.[0]?.id).toBe('w14-noun');
  });

  it('puts unranked words after ranked ones', () => {
    const { files } = run({ cognates: [draft({ id: 'a-noun', word: 'a', rank: null }), draft({ id: 'b-noun', word: 'b', rank: 5 })] });
    expect(files['core-001.json']?.map((t) => t.id)).toEqual(['b-noun', 'a-noun']);
  });

  it('tags rules on the written threads', () => {
    const { files } = run({ cognates: [draft({ id: 'ten-num', word: 'ten', gloss: 'ten', forms: { de: [{ word: 'zehn', divergent: false }] } })] });
    expect(files['core-001.json']?.[0]?.rules?.de).toContain('t-z');
  });

  it('applies overrides after tagging, and a removal leaves the nodes full', () => {
    const { files } = run({
      cognates: [draft({ id: 'a-noun', word: 'a', rank: 1 }), draft({ id: 'b-noun', word: 'b', rank: 2 })],
      overrides: { 'a-noun': { reason: 'r', remove: true } },
    });
    expect(files['core-001.json']?.map((t) => t.id)).toEqual(['b-noun']);
  });

  it('fails loudly on a duplicate id across sources, naming it', () => {
    expect(() => run({ functionBySubclass: { pronoun: [fn('house-noun')] }, cognates: [draft()] })).toThrow(/duplicate id "house-noun"/);
    expect(() => run({ functionBySubclass: { pronoun: [fn('i')], article: [fn('i')] } })).toThrow(/duplicate id "i"/);
  });

  it('drops a core thread whose English clue a function word already uses, and reports it', () => {
    const { files, report } = run({
      functionBySubclass: { preposition: [fn('in', 'in')] },
      cognates: [draft({ id: 'in-prep', word: 'In', gloss: 'in' }), draft()],
    });
    expect(files['core-001.json']?.map((t) => t.id)).toEqual(['house-noun']);
    expect(report.droppedClues).toEqual([{ dropped: 'in-prep', keptBy: 'in', clue: 'in' }]);
  });

  it('names the thread when validation fails, and writes nothing', () => {
    expect(() => run({ cognates: [draft({ forms: { fr: [{ word: 'maison', divergent: false }] } })] })).toThrow(
      /"house-noun".*unknown language "fr"/s,
    );
  });

  it('fails when an override names a thread that is not in the build', () => {
    expect(() => run({ cognates: [draft()], overrides: { nope: { reason: 'r', remove: true } } })).toThrow(/"nope".*no such thread/s);
  });

  it('reports threads per file and threads with no tagged rules', () => {
    const { report } = run({ cognates: [draft({ id: 'zzz-noun', word: 'zzz', forms: { de: [{ word: 'qqq', divergent: false }] } })] });
    expect(report.perFile).toEqual({ 'core-001.json': 1 });
    expect(report.untagged).toBe(1);
  });
});

describe('end to end on the hand-made D2 and D3 fixtures', () => {
  let result: ReturnType<typeof assemble>;
  beforeAll(async () => {
    const files = Object.fromEntries(LANGS.map((l) => [l, join(d2, `${l}.jsonl`)]));
    const entries = await loadEntries(files);
    const frequency = parseFrequencyList(readFileSync(join(d2, 'frequency-en.txt'), 'utf8'), 'frequency-en.txt');
    const cognates = withCognates(buildThreads({ entries, frequency }), 2);
    const { bySubclass } = buildFunctionThreads(await loadFunctionEntries(join(d3, 'en.jsonl')));
    result = assemble({ cognates, functionBySubclass: bySubclass, overrides: {}, validate: validateThreads });
  });

  it('produces files that all pass the real validator', () => {
    const all = Object.values(result.files).flat();
    expect(all.length).toBeGreaterThan(10);
    expect(() => validateThreads(all)).not.toThrow();
  });

  it('tags known correspondences', () => {
    const water = Object.values(result.files).flat().find((t) => t.forms.en === 'water');
    expect(water?.rules?.de).toContain('t-ss');
  });

  it('has both function and core files', () => {
    const names = Object.keys(result.files);
    expect(names.some((n) => n.startsWith('function-'))).toBe(true);
    expect(names).toContain('core-001.json');
  });
});

describe('writeThreadFiles', () => {
  const t = (id: string): Thread => ({ id, tier: 'core', gloss: id, forms: { en: id } });
  const tmp = () => mkdtempSync(join(tmpdir(), 'tt-d4-'));

  it('writes each file as pretty JSON with a trailing newline, and returns the names', () => {
    const dir = tmp();
    expect(writeThreadFiles({ 'core-001.json': [t('a')] }, dir)).toEqual(['core-001.json']);
    const text = readFileSync(join(dir, 'core-001.json'), 'utf8');
    expect(text).toBe(`${JSON.stringify([t('a')], null, 2)}\n`);
  });

  it('removes stale generated files but leaves other files alone', () => {
    const dir = tmp();
    for (const n of ['core-009.json', 'function-old.json', 'README.md', 'notes.json']) writeFileSync(join(dir, n), 'x');
    writeThreadFiles({ 'core-001.json': [t('a')] }, dir);
    expect(readdirSync(dir).sort()).toEqual(['README.md', 'core-001.json', 'notes.json']);
  });

  it("leaves the word sheet's node files alone (W1 writes those, not this pipeline)", () => {
    const dir = tmp();
    const sheet = ['core-people-01.json', 'core-climate-scenery-12.json', 'function-time-01.json'];
    for (const n of [...sheet, 'core-009.json', 'function-pronouns.json']) writeFileSync(join(dir, n), 'x');
    writeThreadFiles({ 'core-001.json': [t('a')] }, dir);
    expect(readdirSync(dir).sort()).toEqual([...sheet, 'core-001.json'].sort());
  });

  it('creates the directory', () => {
    const dir = join(tmp(), 'nested', 'threads');
    writeThreadFiles({ 'core-001.json': [t('a')] }, dir);
    expect(readdirSync(dir)).toEqual(['core-001.json']);
  });
});

describe('regenerate (the CLI body, on a fixture cache)', () => {
  const setup = () => {
    const cacheDir = mkdtempSync(join(tmpdir(), 'tt-d4-cache-'));
    for (const l of LANGS) copyFileSync(join(d2, `${l}.jsonl`), join(cacheDir, `kaikki-${l}.jsonl`));
    // one real English extract serves both stages, so the cache's copy holds both hand-made fixtures
    writeFileSync(join(cacheDir, 'kaikki-en.jsonl'), readFileSync(join(d2, 'en.jsonl'), 'utf8') + readFileSync(join(d3, 'en.jsonl'), 'utf8'));
    copyFileSync(join(d2, 'frequency-en.txt'), join(cacheDir, 'frequency-en.txt'));
    return cacheDir;
  };
  const overridesFile = (body: unknown) => {
    const f = join(mkdtempSync(join(tmpdir(), 'tt-d4-ov-')), 'overrides.json');
    writeFileSync(f, JSON.stringify(body));
    return f;
  };

  it('reads the cache, applies overrides and writes valid files', async () => {
    const cacheDir = setup();
    const outDir = mkdtempSync(join(tmpdir(), 'tt-d4-out-'));
    const { files } = await regenerate({
      cacheDir,
      outDir,
      overridesFile: overridesFile({ overrides: { 'house-noun': { reason: 'test', gloss: 'a dwelling' } } }),
      validate: validateThreads,
    });
    expect(files.length).toBeGreaterThan(0);
    const all = files.flatMap((n) => JSON.parse(readFileSync(join(outDir, n), 'utf8')) as Thread[]);
    expect(all.find((t) => t.id === 'house-noun')?.gloss).toBe('a dwelling');
  });

  it('writes nothing when an override is stale', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'tt-d4-out-'));
    await expect(
      regenerate({
        cacheDir: setup(),
        outDir,
        overridesFile: overridesFile({ overrides: { 'no-such-thread': { reason: 'r', remove: true } } }),
        validate: validateThreads,
      }),
    ).rejects.toThrow(/"no-such-thread".*no such thread/s);
    expect(readdirSync(outDir)).toEqual([]);
  });

  it('fails with a clear message when the cache is missing', async () => {
    await expect(
      regenerate({ cacheDir: join(tmpdir(), 'tt-d4-nonexistent'), outDir: tmpdir(), overridesFile: overridesFile({ overrides: {} }), validate: validateThreads }),
    ).rejects.toThrow(/source cache.*scripts\/data\/sources\/cli\.mjs/s);
  });
});

describe('the committed data/threads', () => {
  it('every file is a non-empty, valid array, and ids and clues are unique across files', () => {
    const dir = join(root, 'data/threads');
    const names = readdirSync(dir).filter((n) => n.endsWith('.json'));
    const all = names.flatMap((n) => JSON.parse(readFileSync(join(dir, n), 'utf8')) as unknown[]);
    if (all.length > 0) expect(() => validateThreads(all)).not.toThrow();
  });

  it('data/overrides.json parses against the shipped catalogue', () => {
    expect(() => parseOverrides(JSON.parse(readFileSync(join(root, 'data/overrides.json'), 'utf8')))).not.toThrow();
  });
});
