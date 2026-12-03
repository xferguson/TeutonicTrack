// Usage: node scripts/data/build-words.ts
// Merges the sheets in data/source/ into data/words/words.json.
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadWords } from './loader.ts';

const words = loadWords('data/source');
mkdirSync('data/words', { recursive: true });
writeFileSync('data/words/words.json', JSON.stringify(words, null, 1) + '\n');
console.log(`wrote ${words.length} words to data/words/words.json`);
