#!/usr/bin/env node
/**
 * Leftover-colour audit. Fails (exit 1) when src/ contains a blue, indigo, purple or pink
 * colour: Tailwind palette classes (blue-500, bg-indigo-50, ...) or hex / rgb literals whose
 * hue sits in the blue-to-pink band. Run it by hand or from any shell: `npm run audit:colors`.
 * No dependencies, no network.
 *
 *   node scripts/audit-colors.mjs            # audit src/
 *   node scripts/audit-colors.mjs --list     # also print every checked hex
 *
 * Allowed on purpose: files listed in ALLOW (brand logos that must keep their own colours).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('../src/', import.meta.url).pathname;
const EXT = /\.(tsx?|css|mjs|js|svg)$/;
const SKIP_DIR = /(^|\/)(__tests__|docs|node_modules|\.next)(\/|$)/;
// Third-party brand marks that legitimately carry their own colours (path fragments).
const ALLOW = ['components/auth/GoogleMark'];

const PALETTE = '(?:blue|indigo|purple|violet|fuchsia|pink|rose|sky|cyan)';
const CLASS_RE = new RegExp(`\\b(?:[a-z-]+:)*(?:bg|text|border|from|to|via|ring|fill|stroke|shadow|divide|outline|accent|decoration|placeholder|caret)-${PALETTE}-\\d{2,3}\\b`, 'g');
const HEX_RE = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
const RGB_RE = /rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/g;

function hue([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s, l };
}
function offPalette(rgb) {
  const { h, s, l } = hue(rgb);
  // cold band: cyan-blue-indigo-violet-magenta-pink, and only if it is visibly coloured
  return h >= 190 && h <= 345 && s >= 0.18 && l > 0.08 && l < 0.97;
}
function hexToRgb(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (SKIP_DIR.test(relative(ROOT, p))) continue;
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (EXT.test(name)) yield p;
  }
}

const problems = [];
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  if (ALLOW.some((a) => rel.includes(a))) continue;
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const m of line.matchAll(CLASS_RE)) problems.push(`${rel}:${i + 1}  class ${m[0]}`);
    for (const m of line.matchAll(HEX_RE)) if (offPalette(hexToRgb(m[0]))) problems.push(`${rel}:${i + 1}  hex ${m[0]}`);
    for (const m of line.matchAll(RGB_RE)) if (offPalette([+m[1], +m[2], +m[3]])) problems.push(`${rel}:${i + 1}  ${m[0]})`);
  });
}

if (problems.length) {
  console.error(`audit-colors: ${problems.length} off-palette colour(s) (no blue/indigo/purple/pink):\n` + problems.map((p) => '  ' + p).join('\n'));
  process.exit(1);
}
console.log('audit-colors: clean (no blue/indigo/purple/pink in src/)');
