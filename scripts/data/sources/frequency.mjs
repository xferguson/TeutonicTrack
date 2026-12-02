/**
 * Parse a FrequencyWords list (hermitdave/FrequencyWords, OpenSubtitles-derived, CC BY-SA):
 * one `word count` pair per line, most frequent first.
 *
 * @param {string} text
 * @param {string} source a file name or URL, used only in error messages
 * @returns {Map<string, { rank: number, count: number }>} keyed by lower-cased word; rank is 1-based
 */
export function parseFrequencyList(text, source) {
  /** @type {Map<string, { rank: number, count: number }>} */
  const out = new Map();
  const lines = text.split('\n');
  let rank = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = (lines[i] ?? '').trim();
    if (line === '') continue;
    const m = /^(\S+)\s+(\d+)$/.exec(line);
    if (!m) throw new Error(`${source}:${i + 1}: expected "word count", got "${line}"`);
    const word = /** @type {string} */ (m[1]).toLowerCase();
    if (out.has(word)) continue;
    rank += 1;
    out.set(word, { rank, count: Number(m[2]) });
  }
  return out;
}
