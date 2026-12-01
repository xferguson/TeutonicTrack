import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

/**
 * Parse one JSON Lines line. Returns null for a blank line.
 * @param {string} raw @param {string} source @param {number} lineNo 1-based
 * @returns {Record<string, unknown> | null}
 */
function parseLine(raw, source, lineNo) {
  const line = raw.trim();
  if (line === '') return null;
  let value;
  try {
    value = JSON.parse(line);
  } catch (e) {
    throw new Error(`${source}:${lineNo}: line is not valid JSON (${e instanceof Error ? e.message : String(e)})`);
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${source}:${lineNo}: expected a JSON object per line`);
  }
  return /** @type {Record<string, unknown>} */ (value);
}

/**
 * Parse JSON Lines text (the kaikki.org extract format): one JSON object per line.
 * Blank lines are skipped. A bad line fails the whole parse, naming the source and line number.
 *
 * @param {string} text
 * @param {string} source a file name or URL, used only in error messages
 * @returns {Record<string, unknown>[]}
 */
export function parseJsonl(text, source) {
  /** @type {Record<string, unknown>[]} */
  const out = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const entry = parseLine(lines[i] ?? '', source, i + 1);
    if (entry) out.push(entry);
  }
  return out;
}

/**
 * Stream the objects of a JSON Lines file without loading it whole (real extracts are gigabytes).
 * Same rules and error messages as `parseJsonl`.
 *
 * @param {string} file
 * @returns {AsyncGenerator<Record<string, unknown>>}
 */
export async function* readJsonlFile(file) {
  const rl = createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity });
  let lineNo = 0;
  for await (const raw of rl) {
    lineNo += 1;
    const entry = parseLine(raw, file, lineNo);
    if (entry) yield entry;
  }
}
