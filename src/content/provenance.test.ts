import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../lang/languages';
import { isUnreviewed, PROVENANCE, UNREVIEWED_LABEL, type ProvenanceTable } from './provenance';

describe('provenance', () => {
  it('covers every language exactly once', () => {
    expect(Object.keys(PROVENANCE).sort()).toEqual(LANGUAGES.map((l) => l.code).sort());
  });

  it('drafts af, nb and is; the rest come from the sheet', () => {
    const drafted = LANGUAGES.filter((l) => PROVENANCE[l.code].source === 'drafted').map((l) => l.code);
    expect(drafted.sort()).toEqual(['af', 'is', 'nb']);
    for (const code of ['en', 'sv', 'da', 'nl', 'de'] as const) expect(PROVENANCE[code].source).toBe('sheet');
  });

  it('flags drafted, unchecked languages as unreviewed', () => {
    expect(isUnreviewed('af')).toBe(true);
    expect(isUnreviewed('nb')).toBe(true);
    expect(isUnreviewed('is')).toBe(true);
    expect(isUnreviewed('de')).toBe(false);
    expect(isUnreviewed('en')).toBe(false);
  });

  it('removes the flag when a reviewer has checked a language', () => {
    const table: ProvenanceTable = {
      ...PROVENANCE,
      is: { source: 'drafted', reviewed: true },
    };
    expect(isUnreviewed('is', table)).toBe(false);
    expect(isUnreviewed('af', table)).toBe(true);
  });

  it('has a plain label', () => {
    expect(UNREVIEWED_LABEL).toBe('drafted, not yet checked by a native speaker');
  });
});
