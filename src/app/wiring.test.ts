import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const read = (path: string) => readFileSync(path, 'utf8');
const SRC = join(__dirname, '..');

describe('composition root wiring', () => {
  it('creates the web speaker in main.tsx only, so one set of unlock listeners is registered', () => {
    const creators = sources(SRC).filter((p) => /createWebSpeaker\(/.test(read(p)));
    expect(creators.map((p) => p.slice(SRC.length + 1))).toEqual(['audio/webSpeaker.ts', 'main.tsx']);
  });

  it('has no global forecastThreads signal: Forecast gets threads through props', () => {
    const users = sources(SRC).filter((p) => /forecastThreads/.test(read(p)));
    expect(users).toEqual([]);
  });
});
