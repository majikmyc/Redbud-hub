#!/usr/bin/env node
/**
 * RedBud Lawn Maintenance Hub — HTML Entity Decoder Utility
 *
 * Reads an HTML-encoded RedBud app file (where characters like `<`, `>`, `"`, `'`, `&`
 * were escaped as `&lt;`, `&gt;`, `&quot;`, `&#39;`, `&amp;`, or numeric/hex entities),
 * decodes all HTML entities back to their actual characters, and saves a clean `index.html`.
 *
 * Usage:
 *   node scripts/decode-html-entities.mjs <input-file> [output-file] [--recursive]
 *
 * Examples:
 *   node scripts/decode-html-entities.mjs encoded-redbud-app.txt index.html
 *   node scripts/decode-html-entities.mjs encoded-redbud-app.html ./dist/index.html --recursive
 */

import fs from 'fs';
import path from 'path';

const NAMED_ENTITIES = {
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
  copy: '\u00A9',
  reg: '\u00AE',
  trade: '\u2122',
  mdash: '\u2014',
  ndash: '\u2013',
  hellip: '\u2026',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201C',
  rdquo: '\u201D',
  bull: '\u2022',
  middot: '\u00B7',
  deg: '\u00B0',
  rarr: '\u2192',
  larr: '\u2190',
  uarr: '\u2191',
  darr: '\u2193',
  times: '\u00D7',
  divide: '\u00F7',
  plusmn: '\u00B1',
  euro: '\u20AC',
  pound: '\u00A3',
  yen: '\u00A5',
  cent: '\u00A2',
  sect: '\u00A7',
  para: '\u00B6',
  laquo: '\u00AB',
  raquo: '\u00BB',
  shy: '\u00AD',
  zwj: '\u200D',
  zwnj: '\u200C',
  ensp: '\u2002',
  emsp: '\u2003',
  thinsp: '\u2009',
  amp: '&',
};

const ENTITY_REGEX = /&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z][a-zA-Z0-9]+);/g;

/**
 * Decodes a single pass of named, decimal, and hexadecimal HTML entities.
 */
export function decodeHtmlEntitiesOnce(input) {
  let replacements = 0;

  const decoded = input.replace(ENTITY_REGEX, (fullMatch, token) => {
    if (token.startsWith('#x') || token.startsWith('#X')) {
      const codePoint = Number.parseInt(token.slice(2), 16);
      if (Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
        replacements += 1;
        return String.fromCodePoint(codePoint);
      }
      return fullMatch;
    }

    if (token.startsWith('#')) {
      const codePoint = Number.parseInt(token.slice(1), 10);
      if (Number.isFinite(codePoint) && codePoint >= 0 && codePoint <= 0x10ffff) {
        replacements += 1;
        return String.fromCodePoint(codePoint);
      }
      return fullMatch;
    }

    const mapped = NAMED_ENTITIES[token] ?? NAMED_ENTITIES[token.toLowerCase()];
    if (mapped !== undefined) {
      replacements += 1;
      return mapped;
    }

    return fullMatch;
  });

  return { decoded, replacements };
}

/**
 * Decodes HTML entities from `input`, optionally repeating for double-encoded files
 * (e.g., `&amp;lt;` -> `&lt;` -> `<`) up to `maxPasses`.
 */
export function decodeHtmlEntities(input, { recursive = false, maxPasses = 5 } = {}) {
  let current = input;
  let totalReplacements = 0;
  let passes = 0;

  const limit = recursive ? Math.max(1, maxPasses) : 1;
  while (passes < limit) {
    const { decoded, replacements } = decodeHtmlEntitiesOnce(current);
    passes += 1;
    totalReplacements += replacements;
    current = decoded;
    if (replacements === 0) break;
  }

  return {
    output: current,
    totalReplacements,
    passes,
  };
}

function main() {
  const rawArgs = process.argv.slice(2);
  const recursive = rawArgs.includes('--recursive') || rawArgs.includes('-r');
  const positionalArgs = rawArgs.filter((arg) => !arg.startsWith('-'));

  if (positionalArgs.length === 0) {
    console.error(
      'Usage: node scripts/decode-html-entities.mjs <input-file> [output-file=index.html] [--recursive]'
    );
    process.exit(1);
  }

  const inputPath = path.resolve(process.cwd(), positionalArgs[0]);
  const outputPath = path.resolve(process.cwd(), positionalArgs[1] || 'index.html');

  if (!fs.existsSync(inputPath)) {
    console.error(`Error: Input file not found at ${inputPath}`);
    process.exit(1);
  }

  const rawContent = fs.readFileSync(inputPath, 'utf8');
  const { output, totalReplacements, passes } = decodeHtmlEntities(rawContent, { recursive });

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, output, 'utf8');

  console.log(
    `Decoded ${totalReplacements} HTML entit${totalReplacements === 1 ? 'y' : 'ies'} in ${passes} pass(es).`
  );
  console.log(`Clean file written to: ${outputPath}`);
}

// Run CLI only when invoked directly
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  main();
}
