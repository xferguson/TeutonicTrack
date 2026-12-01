import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../lang/languages';
import { createRound } from '../loom/round';
import { tracerSource } from './tracerSource';

describe('tracerSource', () => {
  it('has the house thread in all 8 languages', async () => {
    const [house] = await tracerSource.loadThreads();
    expect(house.forms).toEqual({
      en: 'house',
      de: 'Haus',
      nl: 'huis',
      af: 'huis',
      sv: 'hus',
      nb: 'hus',
      da: 'hus',
      is: 'hús',
    });
  });

  it('makes every polygon size playable', async () => {
    const [house] = await tracerSource.loadThreads();
    const others = LANGUAGES.map((l) => l.code).filter((c) => c !== 'en');
    for (let k = 1; k <= others.length; k++) {
      expect(createRound(house, others.slice(0, k)).corners).toHaveLength(k + 1);
    }
  });
});
