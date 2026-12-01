import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { once } from 'node:events';

/**
 * @typedef {(url: string) => Promise<Response>} FetchFn the injectable network function (tests pass a fake)
 * @typedef {{ file: string, sha256: string, fromCache: boolean }} CachedFile
 */

/** @param {string} file @returns {Promise<string>} */
async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

/** @param {string} file */
const sidecarOf = (file) => `${file}.sha256`;

/** @param {string} file @returns {Promise<string | null>} */
async function readSidecar(file) {
  try {
    return (await readFile(sidecarOf(file), 'utf8')).trim();
  } catch (e) {
    if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return null;
    throw e;
  }
}

/**
 * Return a local copy of `url`, downloading it only if it is not already cached and verified.
 *
 * - The body is streamed to `<file>.part` while being hashed, so multi-gigabyte extracts never sit in memory.
 * - The file is renamed into place and its SHA-256 written to `<file>.sha256` only after the download
 *   completes and any pinned checksum matches. A file without a sidecar is therefore an interrupted run, and is refetched.
 * - A cached file is re-hashed against its sidecar (and the pinned checksum, if given) on every run.
 *   A mismatch throws; delete the file and its sidecar to refetch deliberately.
 *
 * @param {{ url: string, file: string, fetchFn: FetchFn, expectedSha256?: string }} opts
 * @returns {Promise<CachedFile>}
 */
export async function fetchCached({ url, file, fetchFn, expectedSha256 }) {
  const recorded = await readSidecar(file);
  if (recorded !== null) {
    const actual = await hashFile(file);
    if (actual !== recorded) {
      throw new Error(`checksum mismatch for cached ${file}: recorded ${recorded}, found ${actual}. Delete it to refetch.`);
    }
    if (expectedSha256 !== undefined && actual !== expectedSha256) {
      throw new Error(`checksum mismatch for cached ${file}: pinned ${expectedSha256}, found ${actual}.`);
    }
    return { file, sha256: actual, fromCache: true };
  }

  await mkdir(dirname(file), { recursive: true });
  const part = `${file}.part`;
  try {
    let res;
    try {
      res = await fetchFn(url);
    } catch (e) {
      throw new Error(`fetching ${url} failed: ${e instanceof Error ? e.message : String(e)}`);
    }
    if (!res.ok) throw new Error(`fetching ${url} failed: HTTP ${res.status}`);
    if (!res.body) throw new Error(`fetching ${url} failed: empty response body`);

    const hash = createHash('sha256');
    const out = createWriteStream(part);
    for await (const chunk of res.body) {
      hash.update(chunk);
      if (!out.write(chunk)) await once(out, 'drain');
    }
    out.end();
    await once(out, 'finish');
    const sha256 = hash.digest('hex');
    if (expectedSha256 !== undefined && sha256 !== expectedSha256) {
      throw new Error(`checksum mismatch for ${url}: pinned ${expectedSha256}, downloaded ${sha256}.`);
    }
    await rename(part, file);
    await writeFile(sidecarOf(file), `${sha256}\n`);
    return { file, sha256, fromCache: false };
  } catch (e) {
    await rm(part, { force: true });
    throw e;
  }
}
