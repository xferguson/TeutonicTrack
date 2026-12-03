// Real forms from the word sheet (data/words/words.json) that the tagger got wrong, or must keep getting right.
import { describe, expect, it } from 'vitest';
import { tagRules } from './tag-rules.mjs';

describe('the English infinitive marker is not part of the word', () => {
  it.each([
    ['to show', 'zeigen', 'de', 't-z'],
    ['to count', 'zählen', 'de', 't-z'],
    ['to hope', 'håbe', 'da', 'o-e'],
    ['to come', 'komme', 'da', 'o-e'],
    ['to listen to', 'zuhören', 'de', 't-z'],
  ])('%s ↔ %s (%s) is not tagged %s', (en, target, lang, rule) => {
    expect(tagRules(en, target, lang)).not.toContain(rule);
  });

  it('still tags the verb itself', () => {
    expect(tagRules('to sit', 'sitzen', 'de')).toContain('t-tz');
    expect(tagRules('to think', 'denken', 'de')).toContain('th-d');
  });
});

describe('a sense note in brackets is not part of the word', () => {
  it.each([
    ['dear (expensive)', 'teuer', 'de'],
    ['dear (expensive)', 'dyr', 'sv'],
    ['light (not heavy)', 'leicht', 'de'],
  ])('%s ↔ %s (%s) is read as the bare word', (en, target, lang) => {
    const bare = en.replace(/\s*\(.*\)$/, '');
    expect(tagRules(en, target, lang)).toEqual(tagRules(bare, target, lang));
  });

  it('still tags the word itself', () => {
    expect(tagRules('dear (expensive)', 'teuer', 'de')).toContain('d-t');
  });
});

describe('phrases are not aligned letter by letter', () => {
  it.each([
    ['it is five o\'clock', 'es ist fünf Uhr', 'de'],
    ['it is half past five', 'es ist halb sechs Uhr', 'de'],
    ['it is twenty minutes to five', 'es ist zwanzig Minuten vor fünf Uhr', 'de'],
    ['United States', 'Vereinigten Staaten', 'de'],
    ['salt water', 'zout water', 'nl'],
  ])('%s ↔ %s (%s) is tagged with nothing', (en, target, lang) => {
    expect(tagRules(en, target, lang)).toEqual([]);
  });

  it('ignores a reflexive pronoun, so the verb is still read', () => {
    expect(tagRules('to wash', 'sich waschen', 'de')).toContain('sh-sch');
    // Dutch wassen has no sch, but the verb is read: it shows the ending English lost
    expect(tagRules('to wash', 'zich wassen', 'nl')).not.toContain('sh-sch');
    expect(tagRules('to wash', 'zich wassen', 'nl')).toContain('lost-endings');
  });

  it('keeps a compound written as one word against an English phrase', () => {
    expect(tagRules('midday meal', 'Mittagessen', 'de')).toContain('ay-ag');
    expect(tagRules('salt water', 'Salzwasser', 'de')).toContain('t-z');
  });
});

describe('old Dutch spellings in the sheet are read as modern Dutch', () => {
  it.each([
    ['fish', 'visch'],
    ['fresh', 'versch'],
    ['flesh', 'vleesch'],
    ['ash', 'asch'],
    ['ash', 'esch'],
    ['wish', 'wensch'],
    ['ash tray', 'aschbakje'],
    ['Englishman', 'Engelschman'],
    ['to wash', 'wasschen'],
  ])('%s ↔ %s is not tagged sh-sch', (en, nl) => {
    expect(tagRules(en, nl, 'nl')).not.toContain('sh-sch');
  });

  it('still tags the Dutch words that really have sch', () => {
    for (const [en, nl] of [
      ['ship', 'schip'],
      ['sheep', 'schaap'],
      ['shoulder', 'schouder'],
      ['friendship', 'vriendschap'],
      ['shoemaker', 'schoenmaker'],
    ] as const) {
      expect(tagRules(en, nl, 'nl'), en).toContain('sh-sch');
    }
  });

  it('still tags the rules that old and modern spelling share', () => {
    expect(tagRules('fish', 'visch', 'nl')).toContain('f-v');
    expect(tagRules('eastern', 'oostersch', 'nl')).toContain('ea-oo');
  });
});

describe('English d-: Latin de-/dis- is not the Germanic d', () => {
  it.each([
    ['to develop', 'entwickeln'],
    ['to defend', 'verteidigen'],
    ['to destroy', 'zerstören'],
    ['to design', 'entwerfen'],
    ['to discover', 'entdecken'],
    ['to distribute', 'verteilen'],
    ['to discharge', 'entlassen'],
    ['to distinguish between', 'unterscheiden zwischen'],
    ['to disappoint', 'enttäuschen'],
    ['to deceive (trans.)', 'betrügen'],
  ])('%s ↔ %s is not tagged d-t', (en, de) => {
    expect(tagRules(en, de, 'de')).not.toContain('d-t');
  });

  it('still tags the Germanic d- words', () => {
    for (const [en, de] of [['deep', 'tief'], ['dead', 'tot'], ['dear (expensive)', 'teuer'], ['death', 'Tod'], ['deaf', 'taub'], ['dew', 'Tau']] as const) {
      expect(tagRules(en, de, 'de'), en).toContain('d-t');
    }
  });
});

describe('English ch is not the k of a Greek word', () => {
  it.each([
    ['school', 'skole', 'nb'],
    ['school', 'skóli', 'is'],
    ['school', 'skool', 'af'],
    ['Christian name', 'skírnarnafn', 'is'],
  ])('%s ↔ %s (%s) is not tagged ch-k', (en, target, lang) => {
    expect(tagRules(en, target, lang)).not.toContain('ch-k');
  });

  it('still tags church, cheese and chin', () => {
    expect(tagRules('church', 'kirke', 'nb')).toContain('ch-k');
    expect(tagRules('cheese', 'kaas', 'nl')).toContain('ch-k');
    expect(tagRules('chin', 'kinn', 'nb')).toContain('ch-k');
  });
});
