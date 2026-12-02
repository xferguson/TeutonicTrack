// Usage: node scripts/data/build-branches.ts
// Orders data/words/words.json into Journey branches and nodes using data/words/frequency.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { buildBranches, type Zipf } from './prioritize.ts';
import type { Word } from './wordlist.ts';

const words: Word[] = JSON.parse(readFileSync('data/words/words.json', 'utf8'));
const freq: Record<string, Zipf> = JSON.parse(readFileSync('data/words/frequency.json', 'utf8'));
const branches = buildBranches(words, freq);
writeFileSync('data/words/branches.json', JSON.stringify(branches, null, 1) + '\n');
const nodes = branches.reduce((n, b) => n + b.nodes.length, 0);
console.log(`wrote ${branches.length} branches, ${nodes} nodes to data/words/branches.json`);
