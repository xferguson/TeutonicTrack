import { describe, expect, it } from 'vitest';
import type { CardRecord } from '../contracts/cards';
import type { LangCode, Thread } from '../contracts/content';
import { HINT_AFTER_MISSES } from '../loom/hints';
import { cardId, newCard, ratingFor } from '../srs/scheduler';
import {
  answer,
  buildItem,
  highlight,
  isComplete,
  loadSeen,
  newSession,
  pickRound,
  unseenLangs,
  useHint,
  whyNoRound,
  type ForecastRound,
  type ForecastRule,
  type PickInput,
} from './forecast';

/** A small deterministic random source (mulberry32). */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);

const R: ForecastRule = {
  id: 'R',
  title: 'Rule R',
  why: 'why R',
  target: { pattern: 'z' },
  counterExamples: [
    { lang: 'de', en: 'c1', target: 'Cde1' },
    { lang: 'de', en: 'c2', target: 'Cde2' },
    { lang: 'de', en: 'c3', target: 'Cde3' },
    { lang: 'nl', en: 'c4', target: 'Cnl1' },
  ],
};
const Q: ForecastRule = { id: 'Q', title: 'Rule Q', why: 'why Q', target: { pattern: 'ei' } };
const RULES = [R, Q];

const word = (i: number, rules?: Thread['rules']): Thread => ({
  id: `w${i}`,
  tier: 'core',
  gloss: `g${i}`,
  forms: { en: `e${i}`, de: `d${i}`, nl: `n${i}`, af: `a${i}`, sv: `s${i}` },
  ...(rules ? { rules } : {}),
});

/** w1 is tagged for de and nl, w2 for nl only; w3 to w6 carry no tags. */
const THREADS: Thread[] = [
  word(1, { de: ['R'], nl: ['R', 'Q'] }),
  word(2, { nl: ['R'] }),
  word(3),
  word(4),
  word(5),
  word(6),
];

const card = (threadId: string, lang: LangCode): CardRecord => newCard(threadId, lang, new Date('2026-12-01T00:00:00Z'));
const cardMap = (...ids: [string, LangCode][]): ReadonlyMap<string, CardRecord> =>
  new Map(ids.map(([t, l]) => [cardId(t, l), card(t, l)]));

const input = (over: Partial<PickInput> = {}): PickInput => ({
  threads: THREADS,
  cards: new Map(),
  active: ['de', 'nl'],
  rule: R,
  rules: RULES,
  ...over,
});

const allForms = (lang: LangCode) => THREADS.map((t) => t.forms[lang]!);

describe('unseenLangs', () => {
  it('lists active, non-English languages the thread has a form in and no card for', () => {
    expect(unseenLangs(THREADS[0], new Map(), ['de', 'nl'])).toEqual(['de', 'nl']);
  });

  it('skips a language that has a card, but not the thread`s other languages', () => {
    expect(unseenLangs(THREADS[0], cardMap(['w1', 'de']), ['de', 'nl'])).toEqual(['nl']);
  });

  it('a card for another thread does not count', () => {
    expect(unseenLangs(THREADS[0], cardMap(['w2', 'de']), ['de', 'nl'])).toEqual(['de', 'nl']);
  });

  it('skips inactive languages, English and languages with no form', () => {
    const t: Thread = { id: 'x', tier: 'core', gloss: 'x', forms: { en: 'x', de: 'y' } };
    expect(unseenLangs(t, new Map(), ['en', 'de', 'nl', 'sv'])).toEqual(['de']);
    expect(unseenLangs(THREADS[0], new Map(), ['sv'])).toEqual(['sv']);
    expect(unseenLangs(THREADS[0], new Map(), [])).toEqual([]);
  });
});

describe('buildItem', () => {
  it('offers 4 distinct choices that include the answer exactly once', () => {
    for (const seed of SEEDS) {
      const item = buildItem(THREADS[0], 'de', THREADS, RULES, seeded(seed))!;
      expect(item.answer).toBe('d1');
      expect(item.choices).toHaveLength(4);
      expect(new Set(item.choices.map((c) => c.toLowerCase())).size).toBe(4);
      expect(item.choices.filter((c) => c === 'd1')).toHaveLength(1);
    }
  });

  it('draws every distractor from a real form in that language, never another language', () => {
    for (const seed of SEEDS) {
      for (const lang of ['de', 'nl'] as const) {
        const item = buildItem(THREADS[0], lang, THREADS, RULES, seeded(seed))!;
        const counters = (R.counterExamples ?? []).filter((e) => e.lang === lang).map((e) => e.target);
        const real = new Set([...allForms(lang), ...counters]);
        for (const c of item.choices) expect(real.has(c)).toBe(true);
        const other = lang === 'de' ? allForms('nl') : allForms('de');
        for (const c of item.choices) expect(other).not.toContain(c);
      }
    }
  });

  it('includes near-misses from the tagged rule`s counter-examples, at most 2', () => {
    for (const seed of SEEDS) {
      const item = buildItem(THREADS[0], 'de', THREADS, RULES, seeded(seed))!;
      const near = item.choices.filter((c) => /^Cde\d$/.test(c));
      expect(near.length).toBeGreaterThanOrEqual(1);
      expect(near.length).toBeLessThanOrEqual(2);
    }
  });

  it('never uses a near-miss from another language`s counter-examples', () => {
    for (const seed of SEEDS) {
      const item = buildItem(THREADS[0], 'nl', THREADS, RULES, seeded(seed))!;
      expect(item.choices.some((c) => /^Cde/.test(c))).toBe(false);
    }
  });

  it('uses only other words` forms when the form has no tagged rule with counter-examples', () => {
    for (const seed of SEEDS) {
      const item = buildItem(THREADS[2], 'de', THREADS, RULES, seeded(seed))!;
      expect(item.rules).toEqual([]);
      for (const c of item.choices) expect(allForms('de')).toContain(c);
    }
  });

  it('reports the catalogue rules tagged on the form and ignores unknown tags', () => {
    const t = word(7, { nl: ['Q', 'ghost', 'R'] });
    const item = buildItem(t, 'nl', [...THREADS, t], RULES, seeded(1))!;
    expect(item.rules.map((r) => r.id)).toEqual(['Q', 'R']);
  });

  it('is deterministic for a seed', () => {
    expect(buildItem(THREADS[0], 'de', THREADS, RULES, seeded(9))).toEqual(buildItem(THREADS[0], 'de', THREADS, RULES, seeded(9)));
  });

  it('treats a spelling that differs only by case as the same choice', () => {
    const t1 = word(1);
    const others = [word(2), word(3), word(4)].map((t, i) => ({ ...t, forms: { ...t.forms, de: i === 0 ? 'D1' : t.forms.de } }));
    for (const seed of SEEDS) {
      const item = buildItem(t1, 'de', [t1, ...others], [], seeded(seed));
      expect(item).toBeNull(); // only 3 other distinct forms once D1 is dropped: 3 distractors needed, 2 left
    }
  });

  it('returns null when fewer than 3 real distractors exist, or the thread has no form', () => {
    expect(buildItem(THREADS[0], 'de', THREADS.slice(0, 3), [], seeded(1))).toBeNull();
    const t: Thread = { id: 'x', tier: 'core', gloss: 'x', forms: { en: 'x' } };
    expect(buildItem(t, 'de', [...THREADS, t], RULES, seeded(1))).toBeNull();
  });

  it('works with exactly 4 forms in the language', () => {
    const item = buildItem(THREADS[0], 'sv', THREADS.slice(0, 4), [], seeded(2))!;
    expect([...item.choices].sort()).toEqual(['s1', 's2', 's3', 's4']);
  });
});

describe('pickRound', () => {
  it('picks a word that shows the opened rule, with an item per language it can offer', () => {
    for (const seed of SEEDS) {
      const round = pickRound(input(), seeded(seed))!;
      expect(['w1', 'w2']).toContain(round.thread.id);
      expect(round.items.length).toBeGreaterThanOrEqual(1);
      const langs = round.items.map((i) => i.lang);
      expect(new Set(langs).size).toBe(langs.length);
      if (round.thread.id === 'w2') expect(langs).toEqual(['nl', 'de']); // the language showing the rule comes first
    }
  });

  it('never offers a word with a card in that language', () => {
    const cards = cardMap(['w1', 'de'], ['w1', 'nl']);
    for (const seed of SEEDS) {
      const round = pickRound(input({ cards }), seeded(seed))!;
      expect(round.thread.id).toBe('w2');
    }
  });

  it('offers only the unseen languages of a partly seen word', () => {
    const cards = cardMap(['w1', 'de'], ['w2', 'nl']);
    for (const seed of SEEDS) {
      const round = pickRound(input({ cards }), seeded(seed))!;
      expect(round.thread.id).toBe('w1');
      expect(round.items.map((i) => i.lang)).toEqual(['nl']);
    }
  });

  it('never offers an inactive language', () => {
    for (const seed of SEEDS) {
      const round = pickRound(input({ active: ['nl'] }), seeded(seed))!;
      expect(round.items.map((i) => i.lang)).toEqual(['nl']);
      const de = pickRound(input({ active: ['de'] }), seeded(seed))!;
      expect(de.thread.id).toBe('w1');
      expect(de.items.map((i) => i.lang)).toEqual(['de']);
    }
  });

  it('offers at most 3 languages, those showing the rule first', () => {
    const threads = [word(1, { sv: ['R'] }), ...THREADS.slice(1)];
    for (const seed of SEEDS) {
      const round = pickRound(input({ threads, active: ['de', 'nl', 'af', 'sv'], rule: R }), seeded(seed))!;
      if (round.thread.id !== 'w1') continue;
      expect(round.items).toHaveLength(3);
      expect(round.items.map((i) => i.lang)).toContain('sv');
    }
  });

  it('can reach a different word as the random source changes', () => {
    const ids = new Set(SEEDS.map((s) => pickRound(input(), seeded(s))!.thread.id));
    expect(ids).toEqual(new Set(['w1', 'w2']));
  });

  it('returns null with no words for the rule, none unseen, or no active language', () => {
    expect(pickRound(input({ rule: { ...R, id: 'ghost' } }), seeded(1))).toBeNull();
    expect(pickRound(input({ cards: cardMap(['w1', 'de'], ['w1', 'nl'], ['w2', 'nl']) }), seeded(1))).toBeNull();
    expect(pickRound(input({ active: [] }), seeded(1))).toBeNull();
    expect(pickRound(input({ threads: [] }), seeded(1))).toBeNull();
  });

  it('does not offer a word whose rule language cannot make a question, even if another language can', () => {
    const noDe = (t: Thread): Thread => ({ ...t, forms: { en: t.forms.en, nl: t.forms.nl } });
    const threads = [word(1, { de: ['R'] }), ...THREADS.slice(2).map(noDe)]; // only w1 has a German form; no other word shows R
    const bare = { ...R, counterExamples: [] };
    for (const seed of SEEDS) {
      expect(pickRound(input({ threads, rule: bare, rules: [bare] }), seeded(seed))).toBeNull();
    }
  });

  it('skips a language that cannot make 4 choices and offers the rest', () => {
    const threads = [word(1, { de: ['R'], nl: ['R'] }), word(2), word(3)];
    const round = pickRound(input({ threads }), seeded(1));
    // de has counter-examples (3), nl has 1: both reach 4 choices with counters + forms; drop nl counters
    expect(round).not.toBeNull();
    const poor = pickRound(input({ threads, rules: [{ ...R, counterExamples: [] }], rule: { ...R, counterExamples: [] } }), seeded(1));
    expect(poor).toBeNull();
  });
});

describe('whyNoRound', () => {
  it('says all-seen when words show the rule but every one has a card', () => {
    const cards = cardMap(['w1', 'de'], ['w1', 'nl'], ['w2', 'nl']);
    expect(whyNoRound(input({ cards }))).toBe('all-seen');
  });

  it('says no-words when nothing shows the rule in the active languages', () => {
    expect(whyNoRound(input({ rule: { ...R, id: 'ghost' } }))).toBe('no-words');
    expect(whyNoRound(input({ active: ['af'] }))).toBe('no-words');
    expect(whyNoRound(input({ threads: [] }))).toBe('no-words');
  });
});

describe('highlight', () => {
  it('marks the letters the rule changes, ignoring case', () => {
    expect(highlight('Zunge', [R])).toEqual([
      { text: 'Z', hit: true },
      { text: 'unge', hit: false },
    ]);
  });

  it('splits around a match in the middle and keeps the text whole', () => {
    const segs = highlight('abzcd', [R]);
    expect(segs).toEqual([
      { text: 'ab', hit: false },
      { text: 'z', hit: true },
      { text: 'cd', hit: false },
    ]);
    expect(segs.map((s) => s.text).join('')).toBe('abzcd');
  });

  it('marks one match per rule and merges touching or overlapping ones', () => {
    expect(highlight('zei', [R, Q])).toEqual([{ text: 'zei', hit: true }]);
    expect(highlight('xeiyz', [R, Q])).toEqual([
      { text: 'x', hit: false },
      { text: 'ei', hit: true },
      { text: 'y', hit: false },
      { text: 'z', hit: true },
    ]);
  });

  it('leaves the form plain when no rule has a pattern, nothing matches, or the pattern is invalid', () => {
    expect(highlight('Wasser', [])).toEqual([{ text: 'Wasser', hit: false }]);
    expect(highlight('Wasser', [R])).toEqual([{ text: 'Wasser', hit: false }]);
    expect(highlight('Wasser', [{ ...R, target: undefined }])).toEqual([{ text: 'Wasser', hit: false }]);
    expect(highlight('Wasser', [{ ...R, target: { pattern: '(' } }])).toEqual([{ text: 'Wasser', hit: false }]);
    expect(highlight('', [R])).toEqual([]);
  });
});

describe('loadSeen', () => {
  it('reads the cards only after the load has finished', async () => {
    let store: ReadonlyMap<string, CardRecord> = new Map();
    const load = async () => {
      await Promise.resolve();
      store = cardMap(['w1', 'de']);
    };
    const seen = await loadSeen(load, () => store);
    expect(seen.has(cardId('w1', 'de'))).toBe(true);
    // so a word whose card is only in storage is not offered as new
    expect(unseenLangs(THREADS[0], seen, ['de', 'nl'])).toEqual(['nl']);
  });

  it('rejects when the load fails, rather than returning an empty map', async () => {
    await expect(loadSeen(() => Promise.reject(new Error('no db')), () => new Map())).rejects.toThrow('no db');
  });
});

describe('a Forecast session and the scheduler', () => {
  const round: ForecastRound = {
    thread: THREADS[0],
    items: [
      { lang: 'de', answer: 'd1', choices: ['d1', 'x1', 'x2', 'x3'], rules: [R] },
      { lang: 'nl', answer: 'n1', choices: ['n1', 'y1', 'y2', 'y3'], rules: [R] },
    ],
  };

  it('a correct first try emits a placement the scheduler rates Good', () => {
    const { state, event } = answer(newSession(round), round, 'de', 'd1');
    expect(event).toEqual({ threadId: 'w1', lang: 'de', result: 'correct', priorMisses: 0 });
    expect(ratingFor(event!)).toBe('good');
    expect(state.items.de).toEqual({ wrong: [], outcome: 'first' });
  });

  it('a wrong answer emits a placement the scheduler rates Again, and the choice is remembered', () => {
    const { state, event } = answer(newSession(round), round, 'de', 'x1');
    expect(event).toEqual({ threadId: 'w1', lang: 'de', result: 'wrong', priorMisses: 0 });
    expect(ratingFor(event!)).toBe('again');
    expect(state.items.de).toEqual({ wrong: ['x1'] });
  });

  it('a second wrong answer counts the first as a prior miss', () => {
    let s = answer(newSession(round), round, 'de', 'x1').state;
    const second = answer(s, round, 'de', 'x2');
    expect(second.event).toMatchObject({ result: 'wrong', priorMisses: 1 });
    s = second.state;
    expect(s.items.de!.wrong).toEqual(['x1', 'x2']);
  });

  it('a correct answer after one miss (no hint) emits Good and is outcome miss', () => {
    const s = answer(newSession(round), round, 'de', 'x1').state;
    const { state, event } = answer(s, round, 'de', 'd1');
    expect(event).toEqual({ threadId: 'w1', lang: 'de', result: 'correct', priorMisses: 1 });
    expect(ratingFor(event!)).toBe('good');
    expect(state.items.de!.outcome).toBe('miss');
  });

  it('a correct answer after the hint emits Hard and is outcome hint', () => {
    const s = useHint(newSession(round));
    expect(s.hintUsed).toBe(true);
    const { state, event } = answer(s, round, 'nl', 'n1');
    expect(event).toEqual({ threadId: 'w1', lang: 'nl', result: 'correct', priorMisses: HINT_AFTER_MISSES });
    expect(ratingFor(event!)).toBe('hard');
    expect(state.items.nl!.outcome).toBe('hint');
  });

  it('a wrong answer after the hint is still Again, and a later correct one is Hard', () => {
    const hinted = useHint(newSession(round));
    const wrong = answer(hinted, round, 'de', 'x1');
    expect(ratingFor(wrong.event!)).toBe('again');
    expect(wrong.event!.priorMisses).toBe(HINT_AFTER_MISSES);
    const right = answer(wrong.state, round, 'de', 'd1');
    expect(right.event!.priorMisses).toBe(HINT_AFTER_MISSES + 1);
    expect(ratingFor(right.event!)).toBe('hard');
    expect(right.state.items.de!.outcome).toBe('miss');
  });

  it('a language answered before the hint stays Good', () => {
    const a = answer(newSession(round), round, 'de', 'd1');
    const s = useHint(a.state);
    expect(s.items.de!.outcome).toBe('first');
    const b = answer(s, round, 'nl', 'n1');
    expect(ratingFor(a.event!)).toBe('good');
    expect(ratingFor(b.event!)).toBe('hard');
  });

  it('ignores a repeated wrong choice, a choice not on offer, and answers after solving', () => {
    const s1 = answer(newSession(round), round, 'de', 'x1').state;
    expect(answer(s1, round, 'de', 'x1').event).toBeNull();
    expect(answer(newSession(round), round, 'de', 'nope').event).toBeNull();
    expect(answer(newSession(round), round, 'sv', 'd1').event).toBeNull();
    const solved = answer(newSession(round), round, 'de', 'd1').state;
    expect(answer(solved, round, 'de', 'x1').event).toBeNull();
    expect(answer(solved, round, 'de', 'd1').event).toBeNull();
  });

  it('does not change the state it is given', () => {
    const s = newSession(round);
    answer(s, round, 'de', 'x1');
    useHint(s);
    expect(s).toEqual({ hintUsed: false, items: {} });
  });

  it('is complete once every language is answered correctly, hint or not', () => {
    let s = newSession(round);
    expect(isComplete(s, round)).toBe(false);
    s = answer(s, round, 'de', 'd1').state;
    expect(isComplete(s, round)).toBe(false);
    s = answer(s, round, 'nl', 'y1').state;
    expect(isComplete(s, round)).toBe(false);
    s = answer(s, round, 'nl', 'n1').state;
    expect(isComplete(s, round)).toBe(true);
  });
});
