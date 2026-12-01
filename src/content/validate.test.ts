import { describe, expect, it } from 'vitest';
import { validateThreads } from './validate';

const house = () => ({
  id: 'house',
  tier: 'core',
  gloss: 'house',
  forms: { en: 'house', de: 'Haus', nl: 'huis' },
});

describe('validateThreads', () => {
  it('accepts well-formed threads and returns them', () => {
    const input = [house(), { id: 'and', tier: 'function', gloss: 'and', forms: { en: 'and', sv: 'och' } }];
    expect(validateThreads(input)).toEqual(input);
  });

  it('accepts optional rules and why', () => {
    const t = { ...house(), rules: { de: ['ou-au'] }, why: 'Same root.' };
    expect(validateThreads([t])).toEqual([t]);
  });

  it('rejects an empty array, since the Loom needs at least one thread', () => {
    expect(() => validateThreads([])).toThrow(/Invalid content: expected at least one thread/);
  });

  it('rejects a non-array', () => {
    expect(() => validateThreads({ threads: [] })).toThrow(/expected an array of threads/);
  });

  it('rejects a thread that is not an object', () => {
    expect(() => validateThreads([house(), 'water'])).toThrow(/thread #1: expected an object/);
  });

  it.each(['id', 'tier', 'gloss', 'forms'])('rejects a missing %s', (field) => {
    const t: Record<string, unknown> = house();
    delete t[field];
    expect(() => validateThreads([t])).toThrow(new RegExp(`thread #0.*: ${field}`));
  });

  it.each([
    ['an empty id', { id: '' }, /thread #0: id must be a non-empty trimmed string/],
    ['an untrimmed id', { id: ' house' }, /id must be a non-empty trimmed string/],
    ['a non-slug id', { id: 'House Word' }, /thread #0 \("House Word"\): id must be a kebab-case slug/],
    ['an unknown tier', { tier: 'basic' }, /thread #0 \("house"\): tier "basic" is not one of/],
    ['a blank gloss', { gloss: '   ' }, /\("house"\): gloss must be a non-empty trimmed string/],
    ['a non-object forms', { forms: ['house'] }, /\("house"\): forms must be an object/],
    ['an unknown language', { forms: { en: 'house', fr: 'maison' } }, /\("house"\): forms\.fr: unknown language "fr"/],
    ['missing forms.en', { forms: { de: 'Haus' } }, /\("house"\): forms\.en is required/],
    ['an empty form', { forms: { en: 'house', de: '' } }, /\("house"\): forms\.de must be a non-empty trimmed string/],
    ['an untrimmed form', { forms: { en: 'house', nl: 'huis ' } }, /forms\.nl must be a non-empty trimmed string/],
    ['a non-string form', { forms: { en: 'house', de: 3 } }, /forms\.de must be a non-empty trimmed string/],
    ['rules for an unknown language', { rules: { xx: ['a'] } }, /\("house"\): rules\.xx: unknown language "xx"/],
    ['rules that are not a list', { rules: { de: 'ou-au' } }, /\("house"\): rules\.de must be an array/],
    ['an empty rule id', { rules: { de: [''] } }, /rules\.de\[0\] must be a non-empty trimmed string/],
    ['a blank why', { why: '' }, /\("house"\): why must be a non-empty trimmed string/],
  ])('rejects %s', (_name, patch, message) => {
    expect(() => validateThreads([{ ...house(), ...patch }])).toThrow(message);
  });

  it('rejects duplicate ids, naming both positions', () => {
    expect(() => validateThreads([house(), { ...house(), gloss: 'home' }])).toThrow(
      /thread #1 \("house"\): duplicate id, first used by thread #0/,
    );
  });

  it.each(['rule', 'Why', 'notes'])('rejects the unknown key %s, naming thread and key', (key) => {
    expect(() => validateThreads([{ ...house(), [key]: 'x' }])).toThrow(
      new RegExp(`thread #0 \\("house"\\): unknown key "${key}"`),
    );
  });

  it('rejects duplicate English clues, ignoring case', () => {
    const home = { id: 'home', tier: 'core', gloss: 'home', forms: { en: 'House', de: 'Heim' } };
    expect(() => validateThreads([house(), home])).toThrow(
      /thread #1 \("home"\): forms\.en "House" duplicates the English clue of thread #0 \("house"\)/,
    );
  });

  it('does not return the caller’s objects, so later mutation cannot corrupt them', () => {
    const input = [house()];
    const [out] = validateThreads(input);
    input[0].forms.en = 'changed';
    expect(out.forms.en).toBe('house');
  });
});
