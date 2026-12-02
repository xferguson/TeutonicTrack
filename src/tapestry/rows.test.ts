import { describe, expect, it } from 'vitest';
import { addWeave, parseTapestry, summarise } from './rows';

describe('addWeave', () => {
  it('adds a first row', () => {
    expect(addWeave([], 'water', ['de', 'nl'])).toEqual([{ threadId: 'water', langs: ['de', 'nl'], weaves: 1 }]);
  });

  it('weaving the same thread again updates its row instead of adding one', () => {
    const rows = addWeave(addWeave([], 'water', ['de']), 'water', ['de', 'sv']);
    expect(rows).toEqual([{ threadId: 'water', langs: ['de', 'sv'], weaves: 2 }]);
  });

  it('keeps rows in the order they were first woven', () => {
    const rows = addWeave(addWeave(addWeave([], 'a', ['de']), 'b', ['de']), 'a', ['de']);
    expect(rows.map((r) => r.threadId)).toEqual(['a', 'b']);
  });

  it('does not mutate its input', () => {
    const before = addWeave([], 'a', ['de']);
    addWeave(before, 'a', ['nl']);
    expect(before[0].weaves).toBe(1);
  });
});

describe('parseTapestry', () => {
  it('accepts a well-formed value', () => {
    const raw = { rows: [{ threadId: 'water', langs: ['de', 'nl'], weaves: 2 }] };
    expect(parseTapestry(raw)).toEqual(raw.rows);
  });

  it('treats missing storage as an empty tapestry', () => {
    expect(parseTapestry(undefined)).toEqual([]);
  });

  it.each([null, 3, 'x', [], { rows: 'no' }, { threads: ['water'] }])('rejects %j', (raw) => {
    expect(parseTapestry(raw)).toBeNull();
  });

  it('drops invalid rows and duplicates, keeping valid ones', () => {
    const raw = {
      rows: [
        { threadId: 'a', langs: ['de'], weaves: 1 },
        { threadId: '', langs: ['de'], weaves: 1 },
        { threadId: 'b', langs: ['xx'], weaves: 1 },
        { threadId: 'c', langs: [], weaves: 1 },
        { threadId: 'd', langs: ['de'], weaves: 0 },
        { threadId: 'e', langs: ['de'], weaves: 1.5 },
        { threadId: 'a', langs: ['nl'], weaves: 4 },
        'junk',
        { threadId: 'f', langs: ['de', 'de', 'nl'], weaves: 1 },
      ],
    };
    expect(parseTapestry(raw)).toEqual([
      { threadId: 'a', langs: ['de'], weaves: 1 },
      { threadId: 'f', langs: ['de', 'nl'], weaves: 1 },
    ]);
  });
});

describe('summarise', () => {
  const gloss = (id: string) => (id === 'water' ? 'water' : undefined);
  it('says none woven for zero rows', () => {
    expect(summarise([], gloss)).toBe('No rows woven yet.');
  });
  it('uses singular for one row', () => {
    expect(summarise([{ threadId: 'water', langs: ['de', 'nl'], weaves: 1 }], gloss)).toBe(
      '1 row woven. water: German, Dutch.',
    );
  });
  it('lists many rows and falls back to the id for unknown threads', () => {
    expect(
      summarise(
        [
          { threadId: 'water', langs: ['de'], weaves: 1 },
          { threadId: 'gone', langs: ['sv'], weaves: 2 },
        ],
        gloss,
      ),
    ).toBe('2 rows woven. water: German. gone: Swedish.');
  });
});
