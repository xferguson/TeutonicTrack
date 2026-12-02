import { describe, expect, it } from 'vitest';
import { addGameResult, parseGameRows } from './gameRows';

describe('addGameResult', () => {
  it('adds a row for a first result, counting plays and correct answers', () => {
    expect(addGameResult([], { game: 'drift', id: 'a', correct: true })).toEqual([
      { game: 'drift', id: 'a', plays: 1, correct: 1 },
    ]);
  });

  it('updates the existing row for the same game and id, keeping its place', () => {
    const rows = addGameResult(addGameResult([], { game: 'drift', id: 'a', correct: true }), {
      game: 'oddOneOut',
      id: 'a',
      correct: false,
    });
    expect(addGameResult(rows, { game: 'drift', id: 'a', correct: false })).toEqual([
      { game: 'drift', id: 'a', plays: 2, correct: 1 },
      { game: 'oddOneOut', id: 'a', plays: 1, correct: 0 },
    ]);
  });
});

describe('parseGameRows', () => {
  it('treats missing data as no rows', () => {
    expect(parseGameRows(undefined)).toEqual([]);
  });

  it('keeps valid rows and drops invalid or duplicate ones', () => {
    const ok = { game: 'drift', id: 'a', plays: 2, correct: 1 };
    expect(
      parseGameRows([ok, { ...ok }, { game: 'chess', id: 'a', plays: 1, correct: 0 }, { ...ok, id: 'b', correct: 5 }, 'junk']),
    ).toEqual([ok]);
  });

  it('returns null when it is not a list', () => {
    expect(parseGameRows({})).toBeNull();
  });
});
