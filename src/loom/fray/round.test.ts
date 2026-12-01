import { describe, expect, it } from 'vitest';
import { createFray, isFrayComplete, placeLetter, type FrayPlan } from './round';

const identity = <T>(xs: T[]) => xs;
const plan = (word: string, gaps: number[], decoys: string[] = []): FrayPlan => ({ threadId: 't', lang: 'de', word, gaps, decoys });

describe('createFray', () => {
  it('turns the removed letters into tray tiles, in the order given by the shuffle', () => {
    const s = createFray(plan('zehn', [0, 3]), identity);
    expect(s.tray.map((t) => t.letter)).toEqual(['z', 'n']);
    expect(s.filled).toEqual({});
    expect(isFrayComplete(s)).toBe(false);
  });

  it('keeps repeated letters as separate tiles with distinct ids', () => {
    const s = createFray(plan('Mutter', [2, 3]), identity);
    expect(s.tray.map((t) => t.letter)).toEqual(['t', 't']);
    expect(new Set(s.tray.map((t) => t.id)).size).toBe(2);
  });

  it('adds decoy letters to the tray, so a one-gap word can still be got wrong', () => {
    const s = createFray(plan('zehn', [0], ['x', 'q']), identity);
    expect(s.tray.map((t) => t.letter)).toEqual(['z', 'x', 'q']);
    expect(new Set(s.tray.map((t) => t.id)).size).toBe(3);
    const wrong = placeLetter(s, s.tray[1].id, 0);
    expect(wrong.result).toBe('wrong');
    expect(wrong.state.tray).toHaveLength(3);
    const right = placeLetter(wrong.state, s.tray[0].id, 0);
    expect(isFrayComplete(right.state)).toBe(true);
    expect(right.event).toEqual({ threadId: 't', lang: 'de', result: 'correct', priorMisses: 1 });
  });

  it('treats a plan with no gaps as already complete', () => {
    expect(isFrayComplete(createFray(plan('hus', []), identity))).toBe(true);
  });

  it('rejects a gap outside the word', () => {
    expect(() => createFray(plan('hus', [3]), identity)).toThrow(/gap/);
  });
});

describe('placeLetter', () => {
  it('accepts the right letter in a gap, with no event until the word is done', () => {
    const s = createFray(plan('zehn', [0, 3]), identity);
    const out = placeLetter(s, s.tray[0].id, 0);
    expect(out.result).toBe('correct');
    expect(out.state.filled).toEqual({ 0: 'z' });
    expect(out.state.tray.map((t) => t.letter)).toEqual(['n']);
    expect(out.event).toBeUndefined();
  });

  it('reports a correct placement with prior misses when the word completes', () => {
    let s = createFray(plan('zehn', [0, 3]), identity);
    const wrong = placeLetter(s, s.tray[1].id, 0); // n into the z gap
    expect(wrong.result).toBe('wrong');
    s = placeLetter(wrong.state, wrong.state.tray[0].id, 0).state;
    const out = placeLetter(s, s.tray[0].id, 3);
    expect(isFrayComplete(out.state)).toBe(true);
    expect(out.event).toEqual({ threadId: 't', lang: 'de', result: 'correct', priorMisses: 1 });
  });

  it('a clean word completes with priorMisses 0', () => {
    let s = createFray(plan('ik', [1]), identity);
    const out = placeLetter(s, s.tray[0].id, 1);
    expect(out.event).toEqual({ threadId: 't', lang: 'de', result: 'correct', priorMisses: 0 });
  });

  it('a wrong letter leaves the state alone but counts a miss', () => {
    const s = createFray(plan('zehn', [0, 3]), identity);
    const out = placeLetter(s, s.tray[1].id, 0); // n into the z gap
    expect(out.result).toBe('wrong');
    expect(out.state.filled).toEqual({});
    expect(out.state.tray).toEqual(s.tray);
    expect(out.state.misses).toBe(1);
  });

  it('reports only the first miss of a word as a wrong placement', () => {
    const s = createFray(plan('zehn', [0, 3]), identity);
    const a = placeLetter(s, s.tray[1].id, 0);
    expect(a.event).toEqual({ threadId: 't', lang: 'de', result: 'wrong', priorMisses: 0 });
    const b = placeLetter(a.state, a.state.tray[1].id, 0);
    expect(b.event).toBeUndefined();
    expect(b.state.misses).toBe(2);
  });

  it('repeated letters are interchangeable between their gaps', () => {
    let s = createFray(plan('Mutter', [2, 3]), identity);
    const first = s.tray[0].id;
    s = placeLetter(s, first, 3).state; // either t fits either gap
    const out = placeLetter(s, s.tray[0].id, 2);
    expect(isFrayComplete(out.state)).toBe(true);
  });

  it('matches letters case-insensitively but shows the word as written', () => {
    const s = createFray(plan('Wasser', [0]), identity);
    expect(s.tray[0].letter).toBe('W');
    expect(placeLetter(s, s.tray[0].id, 0).result).toBe('correct');
  });

  it('throws for an unknown tile, a non-gap or an already filled gap', () => {
    const s = createFray(plan('zehn', [0]), identity);
    expect(() => placeLetter(s, 'nope', 0)).toThrow(/tile/);
    expect(() => placeLetter(s, s.tray[0].id, 2)).toThrow(/gap/);
    const done = placeLetter(s, s.tray[0].id, 0).state;
    expect(() => placeLetter(done, s.tray[0].id, 0)).toThrow();
  });
});
