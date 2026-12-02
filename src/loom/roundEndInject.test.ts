import { describe, expect, it } from 'vitest';
import { injectFields, OPENING_THREAD_MARKER } from '../../e2e/injectFields';

describe('injectFields', () => {
  it('adds the fields right after the opening thread marker', () => {
    const src = `a=[{${OPENING_THREAD_MARKER}forms:{en:\`and\`}}]`;
    expect(injectFields(src, 'why:`x`')).toBe(`a=[{${OPENING_THREAD_MARKER}why:\`x\`,forms:{en:\`and\`}}]`);
  });

  it('throws a clear error when the marker is absent, naming the pattern', () => {
    expect(() => injectFields('var a=1', 'why:`x`')).toThrow(/bundle format changed.*id:`and`/);
  });
});
