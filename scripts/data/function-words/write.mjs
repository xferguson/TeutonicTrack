import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FILE = /^function-.+\.json$/;

/**
 * Write one `function-<subclass>.json` draft per subclass into `dir`.
 * Stale `function-*.json` files from an earlier run (a subclass that now has no threads) are
 * removed, so the folder always matches the latest extraction; other files are left alone.
 *
 * @param {Record<string, import('./build.mjs').FunctionThread[]>} bySubclass
 * @param {string} dir
 * @returns {string[]} the files written
 */
export function writeFunctionThreads(bySubclass, dir) {
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(dir)) if (FILE.test(name)) rmSync(join(dir, name));
  /** @type {string[]} */
  const written = [];
  for (const [subclass, threads] of Object.entries(bySubclass)) {
    const file = join(dir, `function-${subclass}.json`);
    writeFileSync(file, `${JSON.stringify(threads, null, 2)}\n`);
    written.push(file);
  }
  return written;
}
