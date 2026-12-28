#!/usr/bin/env node
/** WCAG AA contrast check for the locked palette (text pairs actually used). `npm run audit:contrast`. */
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const T = { canvas: '#FBF8F3', tile: '#FFFDF9', wash: '#EAF2EE', amberWash: '#F8F4EA', accentWash: '#F8EBE3', brassWash: '#F6EFDD', action: '#1F5D4C', press: '#17463A', forest: '#0F2A22', ink: '#1B211C', muted: '#5B6670', alert: '#A33B2A', accent: '#B4552D', amber: '#8A6A1F', brass: '#B08A3E', white: '#FFFFFF', onInvert: '#F6F1E6', onForest2: '#C9D4CD', field: '#8A8474', fieldDark: '#7C867F', tileDark: '#1A1E1B', canvasDark: '#131614', inputBg: '#FFFEFB', ruleStrong: '#D3C8B4' };
// [foreground, background, min ratio, note]
const PAIRS = [
  ['ink', 'canvas', 4.5], ['ink', 'tile', 4.5], ['muted', 'canvas', 4.5], ['muted', 'tile', 4.5], ['muted', 'wash', 4.5],
  ['action', 'canvas', 4.5], ['action', 'tile', 4.5], ['action', 'wash', 4.5], ['press', 'wash', 4.5], ['white', 'action', 4.5], ['white', 'press', 4.5],
  ['alert', 'canvas', 4.5], ['alert', 'tile', 4.5], ['alert', 'accentWash', 4.5], ['amber', 'tile', 4.5], ['amber', 'amberWash', 4.5], ['ink', 'brassWash', 4.5],
  ['onInvert', 'forest', 4.5], ['onInvert', 'press', 4.5],
  ['onForest2', 'forest', 4.5, 'landing chapter body'], ['amber', 'canvas', 4.5, 'landing stock chip'], ['alert', 'wash', 4.5], ['muted', 'brassWash', 4.5],
  ['brass', 'forest', 3, 'landing chapter numerals (24 px+)'],
  // Edge of a form field (WCAG 1.4.11, 3:1 non-text). `rule` and `rule-strong` are dividers only: they are below 3:1 and must not outline a field.
  ['field', 'tile', 3, 'field border'], ['field', 'canvas', 3, 'field border'], ['field', 'inputBg', 3, 'auth input border'], ['fieldDark', 'tileDark', 3, 'field border, dark'], ['fieldDark', 'canvasDark', 3, 'field border, dark'],
  ['brass', 'tile', 3, 'non-text only (hairlines, dots, indicators)'], ['accent', 'tile', 3, 'non-text / large only: use alert for text'],
];
let bad = 0;
for (const [f, b, min, note] of PAIRS) {
  const r = ratio(T[f], T[b]);
  const ok = r >= min;
  if (!ok) bad++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${f.padEnd(10)} on ${b.padEnd(10)} ${r.toFixed(2)}:1 (min ${min})${note ? '  ' + note : ''}`);
}
process.exit(bad ? 1 : 0);
