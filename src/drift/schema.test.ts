import { describe, expect, it } from 'vitest';
import raw from '../../data/drift/drift.json';
import { LANGUAGES } from '../lang/languages';
import { validateDrift } from './schema';

const pair = (over: Record<string, unknown> = {}) => ({
  id: 'deer-tier',
  lang: 'de',
  english: { form: 'deer', meaning: 'a wild animal with antlers' },
  foreign: { form: 'Tier', meaning: 'animal' },
  ancestor: 'Proto-Germanic *deuzą',
  choices: ['animal', 'deer', 'game meat'],
  history: 'The old word meant any beast. English narrowed it to one kind.',
  source: 'Wiktionary: deer, Tier',
  reviewed: false,
  ...over,
});

const odd = (over: Record<string, unknown> = {}) => ({
  id: 'and-och',
  gloss: 'and',
  items: [
    { lang: 'en', form: 'and' },
    { lang: 'de', form: 'und' },
    { lang: 'nl', form: 'en' },
    { lang: 'sv', form: 'och' },
  ],
  odd: 'sv',
  reason: 'Swedish och comes from a different word.',
  source: 'Wiktionary: och',
  reviewed: false,
  ...over,
});

const data = (p: unknown[] = [pair()], o: unknown[] = [odd()]) => ({ pairs: p, oddSets: o });

describe('validateDrift: good input', () => {
  it('accepts well-formed data and returns it', () => {
    const input = data();
    expect(validateDrift(input)).toEqual(input);
  });

  it('accepts a file with only pairs or only odd sets', () => {
    expect(validateDrift(data([pair()], []))).toEqual(data([pair()], []));
    expect(validateDrift(data([], [odd()]))).toEqual(data([], [odd()]));
  });

  it('accepts English as an odd-one-out item but not as a pair target', () => {
    expect(() => validateDrift(data([pair({ lang: 'en' })], []))).toThrow(/pair "deer-tier": lang/);
  });
});

describe('validateDrift: shape', () => {
  it.each([null, [], 'x', 3])('rejects a non-object root (%j)', (bad) => {
    expect(() => validateDrift(bad)).toThrow(/Invalid drift data: expected an object/);
  });

  it('rejects an empty file, since Drift needs something to ask', () => {
    expect(() => validateDrift(data([], []))).toThrow(/at least one pair or odd set/);
  });

  it('rejects pairs that are not an array', () => {
    expect(() => validateDrift({ pairs: {}, oddSets: [] })).toThrow(/pairs must be an array/);
  });

  it('rejects unknown top-level keys', () => {
    expect(() => validateDrift({ ...data(), extra: 1 })).toThrow(/unknown key "extra"/);
  });
});

describe('validateDrift: pairs', () => {
  it('names the entry and the field on failure', () => {
    expect(() => validateDrift(data([pair({ ancestor: '' })]))).toThrow(
      /Invalid drift data: pair "deer-tier": ancestor must be a non-empty trimmed string/,
    );
  });

  it('names the entry by position when it has no id', () => {
    expect(() => validateDrift(data([pair({ id: undefined })]))).toThrow(/pair #0: id/);
  });

  it('rejects a pair that is not an object', () => {
    expect(() => validateDrift(data(['nope']))).toThrow(/pair #0: expected an object/);
  });

  it('rejects an id that is not a kebab-case slug', () => {
    expect(() => validateDrift(data([pair({ id: 'Deer Tier' })]))).toThrow(/kebab-case slug/);
  });

  it('rejects duplicate ids, naming both positions', () => {
    expect(() => validateDrift(data([pair(), pair()]))).toThrow(/duplicate id "deer-tier" \(also pair #0\)/);
  });

  it('rejects an id reused between a pair and an odd set', () => {
    expect(() => validateDrift(data([pair()], [odd({ id: 'deer-tier' })]))).toThrow(/duplicate id "deer-tier"/);
  });

  it('rejects an unknown language', () => {
    expect(() => validateDrift(data([pair({ lang: 'fr' })]))).toThrow(/pair "deer-tier": lang "fr" is not one of/);
  });

  it('accepts every real target language', () => {
    for (const { code } of LANGUAGES.filter((l) => l.code !== 'en')) {
      expect(() => validateDrift(data([pair({ lang: code })], []))).not.toThrow();
    }
  });

  it('rejects a missing ancestor', () => {
    const p = pair();
    delete (p as Record<string, unknown>).ancestor;
    expect(() => validateDrift(data([p]))).toThrow(/ancestor must be a non-empty/);
  });

  it('rejects a missing or blank history', () => {
    expect(() => validateDrift(data([pair({ history: undefined })]))).toThrow(/history must be/);
    expect(() => validateDrift(data([pair({ history: '   ' })]))).toThrow(/history must be/);
  });

  it('rejects empty or untrimmed form and meaning', () => {
    expect(() => validateDrift(data([pair({ english: { form: '', meaning: 'x' } })]))).toThrow(/english\.form/);
    expect(() => validateDrift(data([pair({ foreign: { form: 'Tier', meaning: ' animal' } })]))).toThrow(
      /foreign\.meaning/,
    );
  });

  it('rejects a missing foreign side', () => {
    expect(() => validateDrift(data([pair({ foreign: undefined })]))).toThrow(/foreign must be an object/);
  });

  it('rejects an ancestor that does not look like a Wiktionary reconstruction', () => {
    expect(() => validateDrift(data([pair({ ancestor: 'old stuff' })]))).toThrow(/ancestor must start with/);
  });

  it('rejects a missing source and a non-boolean reviewed flag', () => {
    expect(() => validateDrift(data([pair({ source: '' })]))).toThrow(/source must be/);
    expect(() => validateDrift(data([pair({ reviewed: 'no' })]))).toThrow(/reviewed must be true or false/);
    expect(() => validateDrift(data([pair({ reviewed: undefined })]))).toThrow(/reviewed must be true or false/);
  });

  it('rejects unknown keys on an entry', () => {
    expect(() => validateDrift(data([pair({ extra: 1 })]))).toThrow(/pair "deer-tier": unknown key "extra"/);
  });
});

describe('validateDrift: choices', () => {
  it('requires exactly three choices', () => {
    expect(() => validateDrift(data([pair({ choices: ['animal', 'deer'] })]))).toThrow(/exactly 3 choices/);
    expect(() => validateDrift(data([pair({ choices: ['animal', 'deer', 'game', 'pet'] })]))).toThrow(
      /exactly 3 choices/,
    );
  });

  it('requires the answer (foreign meaning) among the choices', () => {
    expect(() => validateDrift(data([pair({ choices: ['deer', 'game meat', 'pet'] })]))).toThrow(
      /choices must include the answer "animal" exactly once \(found 0\)/,
    );
  });

  it('rejects the answer appearing twice', () => {
    expect(() => validateDrift(data([pair({ choices: ['animal', 'animal', 'deer'] })]))).toThrow(
      /exactly once \(found 2\)/,
    );
  });

  it('rejects duplicate wrong choices', () => {
    expect(() => validateDrift(data([pair({ choices: ['animal', 'deer', 'deer'] })]))).toThrow(/duplicate choice "deer"/);
  });

  it('rejects empty choices and non-array choices', () => {
    expect(() => validateDrift(data([pair({ choices: ['animal', '', 'deer'] })]))).toThrow(/choices\[1\]/);
    expect(() => validateDrift(data([pair({ choices: 'animal' })]))).toThrow(/choices must be an array/);
  });
});

describe('validateDrift: odd sets', () => {
  it('names the set on failure', () => {
    expect(() => validateDrift(data([], [odd({ reason: '' })]))).toThrow(/odd set "and-och": reason must be/);
  });

  it('requires exactly four items', () => {
    const three = odd().items.slice(0, 3);
    expect(() => validateDrift(data([], [odd({ items: three })]))).toThrow(/exactly 4 items/);
  });

  it('rejects an unknown language in an item', () => {
    const items = odd().items.map((i) => (i.lang === 'nl' ? { ...i, lang: 'xx' } : i));
    expect(() => validateDrift(data([], [odd({ items })]))).toThrow(/items\[2\]\.lang "xx" is not one of/);
  });

  it('rejects an empty form in an item', () => {
    const items = odd().items.map((i, n) => (n === 1 ? { ...i, form: '' } : i));
    expect(() => validateDrift(data([], [odd({ items })]))).toThrow(/items\[1\]\.form/);
  });

  it('rejects a language used twice', () => {
    const items = odd().items.map((i) => (i.lang === 'nl' ? { ...i, lang: 'de' } : i));
    expect(() => validateDrift(data([], [odd({ items })]))).toThrow(/language "de" appears twice/);
  });

  it('requires the odd language to be one of the items', () => {
    expect(() => validateDrift(data([], [odd({ odd: 'is' })]))).toThrow(/odd "is" is not one of the item languages/);
  });

  it('rejects a missing odd marker', () => {
    expect(() => validateDrift(data([], [odd({ odd: undefined })]))).toThrow(/odd must be/);
  });

  it('rejects unknown keys', () => {
    expect(() => validateDrift(data([], [odd({ extra: 1 })]))).toThrow(/unknown key "extra"/);
  });
});

describe('validateDrift: gender', () => {
  const withGender = (gender: unknown, lang = 'de') => pair({ lang, foreign: { form: 'Tier', meaning: 'animal', gender } });

  it('accepts a gender on the foreign form that its language has', () => {
    expect(validateDrift(data([withGender('n')], [])).pairs[0].foreign.gender).toBe('n');
    expect(validateDrift(data([withGender('c', 'sv')], [])).pairs[0].foreign.gender).toBe('c');
  });

  it('leaves the gender out when the data has none (verbs, adjectives)', () => {
    expect(validateDrift(data([pair()], [])).pairs[0].foreign).not.toHaveProperty('gender');
  });

  it('rejects a gender the language does not have, naming the field', () => {
    expect(() => validateDrift(data([withGender('c')], []))).toThrow(/pair "deer-tier": foreign\.gender: "c" is not one of m, f, n, pl/);
    expect(() => validateDrift(data([withGender('x')], []))).toThrow(/foreign\.gender/);
  });

  it('rejects a gender in a language without grammatical gender on nouns', () => {
    expect(() => validateDrift(data([withGender('n', 'af')], []))).toThrow(/foreign\.gender: Afrikaans has no grammatical gender/);
  });

  it('rejects a gender on the English form', () => {
    expect(() => validateDrift(data([pair({ english: { form: 'deer', meaning: 'a deer', gender: 'n' } })], []))).toThrow(
      /english\.gender: English has no grammatical gender/,
    );
  });

  it('accepts and checks genders on odd-one-out items', () => {
    const items = (gender: unknown) => [
      { lang: 'en', form: 'cloud' },
      { lang: 'de', form: 'Wolke', gender },
      { lang: 'nl', form: 'wolk' },
      { lang: 'da', form: 'Sky' },
    ];
    expect(validateDrift(data([], [odd({ items: items('f'), odd: 'da' })])).oddSets[0].items[1]).toEqual({ lang: 'de', form: 'Wolke', gender: 'f' });
    expect(() => validateDrift(data([], [odd({ items: items('c'), odd: 'da' })]))).toThrow(/items\[1\]\.gender: "c" is not one of m, f, n, pl/);
  });
});

describe('data/drift/drift.json', () => {
  const parsed = validateDrift(raw);

  it('passes the schema', () => {
    expect(parsed.pairs.length).toBeGreaterThanOrEqual(18);
    expect(parsed.oddSets.length).toBeGreaterThanOrEqual(7);
  });

  it('covers at least 5 of the 7 target languages', () => {
    const langs = new Set(parsed.pairs.map((p) => p.lang));
    expect(langs.size).toBeGreaterThanOrEqual(5);
  });

  it('is honest: nothing is marked reviewed, and every entry names a source', () => {
    for (const e of [...parsed.pairs, ...parsed.oddSets]) {
      expect(e.reviewed, e.id).toBe(false);
      expect(e.source, e.id).toMatch(/Wiktionary/);
    }
  });

  it('gives the foreign nouns their genders, so Drift can tint them', () => {
    const genderOf = (id: string) => parsed.pairs.find((p) => p.id === id)?.foreign.gender;
    expect(genderOf('deer-tier')).toBe('n');
    expect(genderOf('town-zaun')).toBe('m');
    expect(genderOf('tide-zeit')).toBe('f');
    expect(genderOf('knight-knaegt')).toBe('c');
    expect(genderOf('starve-sterben')).toBeUndefined();
  });

  it('includes the pairs the brief names', () => {
    const ids = parsed.pairs.map((p) => p.id);
    for (const id of ['deer-tier', 'starve-sterben', 'town-zaun', 'hound-hund', 'knight-knecht', 'sky-sky']) {
      expect(ids).toContain(id);
    }
  });
});
