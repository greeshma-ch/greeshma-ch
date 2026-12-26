import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = dirname(fileURLToPath(import.meta.url));
const fontPath = resolve(__dirname, '..', 'fonts', 'JetBrainsMono-Regular.ttf');
const fontBuffer = readFileSync(fontPath);

/**
 * Subset JetBrains Mono to only the unique characters used in a card
 * and return an inline @font-face CSS rule with base64 WOFF2 data.
 */
export async function buildFontFace(text) {
  const uniqueChars = [...new Set([...text, ' '])].join('');
  const subset = await subsetFont(fontBuffer, uniqueChars, {
    targetFormat: 'woff2'
  });
  const base64 = subset.toString('base64');
  return `@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400 700;
  font-display: block;
  src: url('data:font/woff2;base64,${base64}') format('woff2');
}`;
}
