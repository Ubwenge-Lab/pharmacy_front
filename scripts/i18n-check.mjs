#!/usr/bin/env node
// i18n gate. Fails (exit 1) when:
//   1. an English key is missing in fr or rw (or fr/rw has a key en does not have),
//   2. a string's {{placeholders}} differ between languages,
//   3. any copy contains an em or en dash.
// Reports only (never fails) when fr/rw text is identical to English for keys added since the baseline;
// legitimate cognates (Total, Patient, Stock, ...) are fine. Set I18N_IDENTICAL_MAX=<percent> to make the
// report fail above a share of new keys (default: report only).
// Baseline: scripts/i18n-baseline.json lists keys that existed before this check; update it with --update-baseline.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ts = createRequire(path.join(root, 'package.json'))('typescript');

export function loadDict(lang) {
  const src = fs.readFileSync(path.join(process.env.I18N_DICT_DIR || path.join(root, 'src/lib/i18n'), `${lang}.ts`), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: 'commonjs' } }).outputText;
  const m = { exports: {} };
  new Function('exports', 'module', js)(m.exports, m);
  return m.exports[lang];
}
export function flatten(o, prefix = '', out = {}) {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object') flatten(v, `${prefix}${k}.`, out);
    else out[`${prefix}${k}`] = v;
  }
  return out;
}
const ph = (s) => (String(s).match(/\{\{\s*\w+\s*\}\}/g) || []).map((x) => x.replace(/\s/g, '')).sort().join(',');

export function check({ identicalMax } = {}) {
  const en = flatten(loadDict('en'));
  const langs = { fr: flatten(loadDict('fr')), rw: flatten(loadDict('rw')) };
  const baselinePath = path.join(root, 'scripts/i18n-baseline.json');
  const baseline = fs.existsSync(baselinePath) ? JSON.parse(fs.readFileSync(baselinePath, 'utf8')) : null;
  const known = baseline ? new Set(baseline.keys) : null;
  const allowMissing = new Set(baseline?.knownIssues ?? []);
  const errors = []; const report = [];
  for (const [lang, d] of Object.entries(langs)) {
    for (const k of Object.keys(en)) {
      const id = `${lang}:${k}`;
      if (!(k in d)) { if (!allowMissing.has(id)) errors.push(`${id} is missing`); continue; }
      if (typeof d[k] !== 'string' || d[k].trim() === '') { if (!allowMissing.has(id)) errors.push(`${id} is empty`); continue; }
      if (typeof en[k] === 'string' && ph(en[k]) !== ph(d[k]) && !allowMissing.has(`${id}#ph`)) errors.push(`${id} placeholders differ: en [${ph(en[k])}] vs [${ph(d[k])}]`);
    }
    for (const k of Object.keys(d)) if (!(k in en) && !allowMissing.has(`${lang}:${k}#extra`)) errors.push(`${lang}:${k} is not in en`);
    let fresh = 0; let same = 0; const sameKeys = [];
    for (const k of Object.keys(en)) {
      if (known && known.has(k)) continue;
      fresh++;
      if (typeof en[k] === 'string' && d[k] === en[k] && /[A-Za-z]{4,}/.test(en[k])) { same++; sameKeys.push(k); }
    }
    report.push({ lang, fresh, same, sameKeys });
    if (identicalMax != null && fresh > 0 && (same / fresh) * 100 > identicalMax) errors.push(`${lang}: ${same}/${fresh} new keys are identical to English (max ${identicalMax}%)`);
  }
  for (const [lang, d] of Object.entries({ en, ...langs })) {
    for (const [k, v] of Object.entries(d)) if (typeof v === 'string' && /—| – /.test(v) && !allowMissing.has(`${lang}:${k}#dash`)) errors.push(`${lang}:${k} contains an em or en dash`);
  }
  return { errors, report, enKeys: Object.keys(en), en, langs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--update-baseline')) {
    const r = check();
    const issues = r.errors.map((e) => {
      const m = e.match(/^(\w+):(\S+) (is missing|is empty|placeholders differ|is not in en|contains an em)/);
      if (!m) return null;
      return m[3] === 'is not in en' ? `${m[1]}:${m[2]}#extra` : m[3] === 'placeholders differ' ? `${m[1]}:${m[2]}#ph` : m[3].startsWith('contains') ? `${m[1]}:${m[2]}#dash` : `${m[1]}:${m[2]}`;
    }).filter(Boolean);
    fs.writeFileSync(path.join(root, 'scripts/i18n-baseline.json'), JSON.stringify({ note: 'Keys that existed when the i18n gate was added, and known issues grandfathered in. Fix issues and remove them; do not add new ones.', keys: r.enKeys, knownIssues: issues }, null, 0) + '\n');
    console.log(`baseline written: ${r.enKeys.length} keys, ${issues.length} grandfathered issues`);
  } else {
    const max = process.env.I18N_IDENTICAL_MAX ? Number(process.env.I18N_IDENTICAL_MAX) : undefined;
    const { errors, report } = check({ identicalMax: max });
    for (const r of report) console.log(`${r.lang}: ${r.fresh} new keys since baseline, ${r.same} identical to English${r.same ? ' (report only): ' + r.sameKeys.slice(0, 15).join(', ') : ''}`);
    if (errors.length) { console.error(`\n${errors.length} i18n problem(s):\n` + errors.slice(0, 80).map((e) => ' - ' + e).join('\n')); process.exit(1); }
    console.log('i18n check passed');
  }
}
