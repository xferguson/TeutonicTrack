import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Thread } from '../../src/contracts/content';
import { coverage, renderReport, rulesAtLeast } from './rule-coverage';

const t = (id: string, forms: Record<string, string>, rules?: Record<string, string[]>): Thread =>
  ({ id, tier: 'core', gloss: id, forms: { en: id, ...forms }, ...(rules ? { rules } : {}) }) as Thread;

const threads: Thread[] = [
  t('water', { de: 'Wasser', nl: 'water' }, { de: ['t-ss'] }),
  t('eat', { de: 'essen' }, { de: ['t-ss'] }),
  t('ten', { de: 'zehn', sv: 'tio' }, { de: ['t-z'] }),
  t('plain', { de: 'Hand' }),
];

describe('coverage', () => {
  it('counts the threads each rule tags, per language', () => {
    const c = coverage(threads);
    expect(c.find((r) => r.id === 't-ss')).toMatchObject({ threads: 2, perLang: { de: { count: 2 } } });
    expect(c.find((r) => r.id === 't-z')).toMatchObject({ threads: 1 });
  });

  it('counts a thread once per rule even when several languages carry it', () => {
    const c = coverage([t('book', { de: 'Buch', nl: 'boek' }, { de: ['k-ch'], nl: ['k-ch'] })]);
    expect(c[0]).toMatchObject({ id: 'k-ch', threads: 1, perLang: { de: { count: 1 }, nl: { count: 1 } } });
  });

  it('keeps at most five examples per language, as "en ↔ form"', () => {
    const many = Array.from({ length: 9 }, (_, i) => t(`w${i}`, { de: `f${i}` }, { de: ['t-z'] }));
    const ex = coverage(many)[0]!.perLang.de!.examples;
    expect(ex).toHaveLength(5);
    expect(ex[0]).toBe('w0 ↔ f0');
  });

  it('sorts rules by thread count, most first', () => {
    expect(coverage(threads).map((r) => r.id)).toEqual(['t-ss', 't-z']);
  });

  it('is empty for no threads and for threads with no tags', () => {
    expect(coverage([])).toEqual([]);
    expect(coverage([t('plain', { de: 'Hand' })])).toEqual([]);
  });
});

describe('rulesAtLeast', () => {
  it('lists the rules that tag at least n threads', () => {
    expect(rulesAtLeast(coverage(threads), 2)).toEqual(['t-ss']);
    expect(rulesAtLeast(coverage(threads), 1)).toEqual(['t-ss', 't-z']);
  });
});

describe('renderReport', () => {
  const hand = [{ rule: 't-ss', lang: 'de', en: 'water', form: 'Wasser', verdict: 'ok' as const }];
  const out = renderReport(coverage(threads), { minThreads: 2, hand, rulesInCatalogue: ['t-ss', 't-z', 'p-pf'] });

  it('lists the rules at the threshold and the rules that tag nothing', () => {
    expect(out).toContain('Rules tagging at least 2 threads');
    expect(out).toMatch(/- `t-ss`: 2/);
    expect(out).toMatch(/Rules tagging no thread[\s\S]*`p-pf`/);
  });

  it('writes one sentence per line and one item per heading, so edits do not conflict', () => {
    expect(out).toContain('### `t-ss`');
    expect(out).toContain('de: 2 threads');
  });

  it('records the hand check with false positives listed', () => {
    expect(out).toContain('Hand check');
    expect(out).toContain('1 forms checked, 0 false positives');
  });

  it('lists real instances the tagger misses on their own', () => {
    const missed = [...hand, { rule: 'ou-ui', lang: 'af', en: 'outer', form: 'buitenste', verdict: 'missed' as const, note: 'prefix b-' }];
    const report = renderReport(coverage(threads), { minThreads: 2, hand: missed, rulesInCatalogue: ['t-ss'] });
    expect(report).toContain('2 forms checked, 0 false positives (0 still tagged, 0 fixed in the tagger), 1 missed.');
    expect(report).toMatch(/### Missed\n\n- `ou-ui` af: outer ↔ buitenste: missed, prefix b-/);
    expect(report).not.toMatch(/Judged correct[\s\S]*buitenste/);
  });
});

describe('the committed data', () => {
  const dir = 'data/threads';
  const all = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')) as Thread[]);

  it('has the report on disk matching a fresh run', () => {
    const hand = JSON.parse(readFileSync('scripts/data/rules/hand-check.json', 'utf8'));
    const catalogue = JSON.parse(readFileSync('data/rules/catalogue.json', 'utf8')) as { rules: { id: string }[] };
    const fresh = renderReport(coverage(all), { minThreads: 8, hand, rulesInCatalogue: catalogue.rules.map((r) => r.id) });
    expect(readFileSync('data/words/rule-coverage.md', 'utf8')).toBe(fresh);
  });

  it('hand-checks at least 50 tags that are really in the data', () => {
    const hand = JSON.parse(readFileSync('scripts/data/rules/hand-check.json', 'utf8')) as {
      rule: string;
      lang: string;
      en: string;
      form: string;
      verdict: string;
    }[];
    expect(hand.length).toBeGreaterThanOrEqual(50);
    for (const h of hand) {
      const th = all.find((x) => x.forms.en === h.en || x.id === h.en);
      expect(th?.forms[h.lang as 'de'], `${h.en} ${h.lang}`).toBe(h.form);
      const tags = th?.rules?.[h.lang as 'de'] ?? [];
      if (h.verdict === 'fixed' || h.verdict === 'missed') expect(tags, `${h.en} ${h.lang}`).not.toContain(h.rule);
      else expect(tags, `${h.en} ${h.lang}`).toContain(h.rule);
    }
  });
});
