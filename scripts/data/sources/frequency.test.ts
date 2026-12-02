import { describe, expect, it } from 'vitest';
import { parseFrequencyList } from './frequency.mjs';

describe('parseFrequencyList', () => {
  it('maps lower-cased words to a 1-based rank and count, in file order', () => {
    const list = parseFrequencyList('you 100\nI 90\nthe 80\n', 'en.txt');
    expect(list.get('you')).toEqual({ rank: 1, count: 100 });
    expect(list.get('i')).toEqual({ rank: 2, count: 90 });
    expect(list.get('the')).toEqual({ rank: 3, count: 80 });
    expect(list.size).toBe(3);
  });

  it('is empty for empty input and tolerates blank lines and CRLF', () => {
    expect(parseFrequencyList('', 'en.txt').size).toBe(0);
    expect(parseFrequencyList('a 3\r\n\r\nb 2\r\n', 'en.txt').get('b')).toEqual({ rank: 2, count: 2 });
  });

  it('keeps the first (highest) rank of a repeated word', () => {
    const list = parseFrequencyList('Read 9\nread 5\n', 'en.txt');
    expect(list.get('read')).toEqual({ rank: 1, count: 9 });
    expect(list.size).toBe(1);
  });

  it('fails clearly, naming the line, when a line is not "word count"', () => {
    expect(() => parseFrequencyList('a 3\nbroken\n', 'en.txt')).toThrow(/en\.txt:2/);
    expect(() => parseFrequencyList('a three\n', 'en.txt')).toThrow(/en\.txt:1/);
  });
});
