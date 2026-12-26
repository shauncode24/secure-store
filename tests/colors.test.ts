// CLAUDE.md, rule 1: src/styles/colors.css is the only file with colour values.
// Stylelint enforces this for CSS files; this test covers TS/TSX and checks that every
// var(--color-…) used anywhere in src/ is actually defined in colors.css.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(import.meta.dirname, '..');
const srcDir = join(root, 'src');
const colorsFile = join(srcDir, 'styles', 'colors.css');

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const path = join(dir, d.name);
    return d.isDirectory() ? listFiles(path) : [path];
  });
}

const rel = (p: string) => relative(root, p).split(sep).join('/');
const sourceFiles = listFiles(srcDir).filter((f) => /\.(css|ts|tsx)$/.test(f));
const scriptFiles = sourceFiles.filter((f) => /\.tsx?$/.test(f));

const HEX = /(?<![\w&])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi;
const COLOUR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\s*\(/gi;

describe('colour rule', () => {
  it('has no colour literals in TS/TSX files', () => {
    const offenders = scriptFiles.flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      const hits = [...(text.match(HEX) ?? []), ...(text.match(COLOUR_FN) ?? [])];
      return hits.map((hit) => `${rel(file)}: ${hit}`);
    });
    expect(offenders).toEqual([]);
  });

  it('defines every --color-* token that src/ uses', () => {
    const defined = new Set(
      [...readFileSync(colorsFile, 'utf8').matchAll(/(--color-[\w-]+)\s*:/g)].map((m) => m[1]),
    );
    const missing = sourceFiles.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/var\(\s*(--color-[\w-]+)/g)]
        .map((m) => m[1])
        .filter((token) => !defined.has(token))
        .map((token) => `${rel(file)}: ${String(token)}`),
    );
    expect(missing).toEqual([]);
  });
});
