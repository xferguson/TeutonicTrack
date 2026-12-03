import { describe, expect, it, vi } from 'vitest';
import type { LangCode, Thread } from '../contracts/content';
import type { Speaker } from '../contracts/speaker';
import { speakSet, whyNotes, type RuleCatalogue } from './roundEnd';
import { ruleCatalogue } from './roundEndRules';

const catalogue: RuleCatalogue = {
  version: 1,
  rules: [
    { id: 't-z', title: 'English t ↔ German z', why: 'German turned t into z.' },
    { id: 'k-ch', title: 'English k ↔ Dutch ch', why: 'A hard k became ch.' },
  ],
} as unknown as RuleCatalogue;

const thread = (extra: Partial<Thread> = {}): Thread => ({
  id: 'ten',
  tier: 'core',
  gloss: 'ten',
  forms: { en: 'ten', de: 'zehn', nl: 'tien' },
  ...extra,
});

describe('whyNotes', () => {
  it('is empty when the thread has neither why text nor rules', () => {
    expect(whyNotes(thread(), catalogue)).toEqual([]);
  });

  it('is empty for an empty rules map', () => {
    expect(whyNotes(thread({ rules: {} }), catalogue)).toEqual([]);
  });

  it('gives the thread why text as an untitled note', () => {
    expect(whyNotes(thread({ why: 'Old word.' }), catalogue)).toEqual([{ text: 'Old word.' }]);
  });

  it('adds one note per distinct rule, in order, after the why text', () => {
    const t = thread({ why: 'Old word.', rules: { de: ['t-z'], nl: ['k-ch', 't-z'] } });
    expect(whyNotes(t, catalogue)).toEqual([
      { text: 'Old word.' },
      { title: 'English t ↔ German z', text: 'German turned t into z.' },
      { title: 'English k ↔ Dutch ch', text: 'A hard k became ch.' },
    ]);
  });

  it('keeps only the rules shown by the languages in play, when they are given', () => {
    const t = thread({ rules: { de: ['t-z'], nl: ['k-ch'] } });
    expect(whyNotes(t, catalogue, ['en', 'nl'])).toEqual([{ title: 'English k ↔ Dutch ch', text: 'A hard k became ch.' }]);
    expect(whyNotes(t, catalogue, ['en', 'sv'])).toEqual([]);
    expect(whyNotes(thread({ why: 'Old word.', rules: { de: ['t-z'] } }), catalogue, ['sv'])).toEqual([{ text: 'Old word.' }]);
  });

  it('skips a rule id missing from the catalogue, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const t = thread({ rules: { de: ['nope', 't-z'] } });
    expect(whyNotes(t, catalogue)).toEqual([{ title: 'English t ↔ German z', text: 'German turned t into z.' }]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('nope'));
    warn.mockRestore();
  });

  it('shows no chip content when only unknown rules are tagged', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(whyNotes(thread({ rules: { de: ['nope'] } }), catalogue)).toEqual([]);
    warn.mockRestore();
  });
});

describe('the shipped rule catalogue', () => {
  it('loads and validates', () => {
    expect(ruleCatalogue.rules.length).toBeGreaterThan(0);
    expect(whyNotes(thread({ rules: { de: ['t-z'] } }), ruleCatalogue)[0].title).toContain('German z');
  });
});

function fakeSpeaker(missing: LangCode[] = []) {
  const spoken: string[] = [];
  const speaker: Speaker = {
    available: (lang) => !missing.includes(lang),
    speak: async (lang, text) => void spoken.push(`${lang}:${text}`),
  };
  return { speaker, spoken };
}

const items = [
  { lang: 'en', text: 'ten' },
  { lang: 'de', text: 'zehn' },
  { lang: 'nl', text: 'tien' },
] as const;

describe('speakSet', () => {
  it('speaks every form in corner order', async () => {
    const { speaker, spoken } = fakeSpeaker();
    const out = await speakSet(speaker, items, () => false);
    expect(spoken).toEqual(['en:ten', 'de:zehn', 'nl:tien']);
    expect(out.silent).toEqual([]);
  });

  it('waits for each word to finish before the next', async () => {
    const log: string[] = [];
    const speaker: Speaker = {
      available: () => true,
      speak: async (_l, text) => {
        log.push(`start ${text}`);
        await Promise.resolve();
        log.push(`end ${text}`);
      },
    };
    await speakSet(speaker, items, () => false);
    expect(log.slice(0, 4)).toEqual(['start ten', 'end ten', 'start zehn', 'end zehn']);
  });

  it('stops before the next word once told to', async () => {
    const { speaker, spoken } = fakeSpeaker();
    let stop = false;
    const wrapped: Speaker = {
      available: speaker.available,
      speak: async (l, t) => {
        await speaker.speak(l, t);
        stop = true;
      },
    };
    await speakSet(wrapped, items, () => stop);
    expect(spoken).toEqual(['en:ten']);
  });

  it('speaks nothing if already stopped', async () => {
    const { speaker, spoken } = fakeSpeaker();
    await speakSet(speaker, items, () => true);
    expect(spoken).toEqual([]);
  });

  it('skips languages with no voice and reports them', async () => {
    const { speaker, spoken } = fakeSpeaker(['de']);
    const out = await speakSet(speaker, items, () => false);
    expect(spoken).toEqual(['en:ten', 'nl:tien']);
    expect(out.silent).toEqual(['de']);
  });

  it('handles an empty set and a single word', async () => {
    const { speaker, spoken } = fakeSpeaker();
    expect((await speakSet(speaker, [], () => false)).silent).toEqual([]);
    await speakSet(speaker, [items[0]], () => false);
    expect(spoken).toEqual(['en:ten']);
  });
});
