#!/usr/bin/env node
/**
 * Language review pack: lets a native speaker check the Kinyarwanda and French screens without logging in anywhere.
 *
 *   npm run build && npx next start -p 3900 &            # a production build, API is mocked, no back end needed
 *   node scripts/language-review-pack.mjs --base http://localhost:3900 --out "<folder>" [--langs rw,fr] [--only <regex on page name>]
 *
 * It opens the main pages of every portal (patient, pharmacy owner, staff, cashier, branch, hospital admin / doctor /
 * nurse / receptionist, super admin, system admin, landing, how-it-works) with the mocked API of `scripts/qa/cases-all.mjs`,
 * in each language, at 390x844 and 1440x900, and writes ONE folder:
 *   index.html   per portal, per page: the screenshots and the list of visible strings (en | fr | rw | status)
 *   strings.csv  key, en, fr, rw, portal, page, status, reviewer_note   (open in a spreadsheet and mark it up)
 *   shots/       WebP screenshots (the folder is kept under 150 MB)
 *
 * status: CHECK when the string uses a word marked CHECK in docs/GLOSSARY.md, when the Kinyarwanda is identical to the English
 * (probably untranslated), or when no dictionary entry was found (text that comes from data is shown as DATA); otherwise OK.
 * The output folder is NOT part of the repository.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = arg('base', 'http://localhost:3900');
const OUT = path.resolve(arg('out', path.join(root, 'language-review-pack')));
const LANGS = arg('langs', 'rw,fr').split(',');
const ONLY = arg('only', '');
const MAX_MB = 150;
const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:4000';
const chrome = process.env.CHROME_PATH || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const require = createRequire(path.join(root, 'package.json'));
const sharp = require('sharp');
const NOW = new Date('2026-12-28T07:00:00Z');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const tok = (c) => ['e30', b64({ exp: Math.floor(NOW.getTime() / 1000) + 86400, ...c }), 'sig'].join('.');

// ---- pages: every portal from the mocked-API runner, plus the public pages ----
const { CASES: ALL } = await import(pathToFileURL(path.join(root, 'scripts/qa/cases-all.mjs')).href);
const PORTALS = [
  ['patient', 'Patient'], ['owner', 'Pharmacy owner'], ['staff', 'Pharmacy staff (pharmacist)'], ['cashier', 'Cashier'], ['branch', 'Branch manager'],
  ['hadmin', 'Hospital admin'], ['doctor', 'Hospital doctor'], ['nurse', 'Hospital nurse'], ['recept', 'Hospital receptionist'],
  ['superadmin', 'Super admin'], ['sysadmin', 'System admin'], ['public', 'Landing and how it works'],
];
const portalOf = (name) => name.split('_')[0];
const pages = ALL.map((c) => ({ ...c, portal: portalOf(c.name), page: c.path }));
const publicApi = [[/notifications/, []]];
pages.push(
  { name: 'public_landing', portal: 'public', page: '/', path: '/', api: publicApi },
  { name: 'public_how-it-works', portal: 'public', page: '/how-it-works', path: '/how-it-works', api: publicApi },
  { name: 'public_find', portal: 'public', page: '/find', path: '/find', api: publicApi },
  { name: 'public_login', portal: 'public', page: '/login', path: '/login', api: publicApi },
);
const selected = pages.filter((p) => !ONLY || new RegExp(ONLY).test(p.name));

// ---- dictionaries and glossary ----
const ts = require('typescript');
function loadDict(lang) {
  const src = fs.readFileSync(path.join(root, `src/lib/i18n/${lang}.ts`), 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: 'commonjs' } }).outputText;
  const m = { exports: {} };
  new Function('exports', 'module', js)(m.exports, m);
  return m.exports[lang];
}
const flatten = (o, p = '', out = {}) => {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object') flatten(v, `${p}${k}.`, out);
    else out[`${p}${k}`] = String(v);
  }
  return out;
};
const D = { en: flatten(loadDict('en')), fr: flatten(loadDict('fr')), rw: flatten(loadDict('rw')) };
const norm = (s) => s.replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
// reverse index: displayed text (in the language) -> keys; {{x}} values become regexes
const reverse = {};
for (const lang of LANGS) {
  const exact = new Map(); const patterns = [];
  for (const [k, v] of Object.entries(D[lang])) {
    if (/\{\{/.test(v)) {
      if (norm(v).replace(/\{\{\s*\w+\s*\}\}/g, '').replace(/[^a-zà-ÿ]/g, '').length < 6) continue; // nearly all placeholder: would match anything
      const re = new RegExp('^' + norm(v).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\{\s*\w+\s*\}\}/g, '.+?') + '$');
      patterns.push([re, k]);
    } else { const n = norm(v); if (!exact.has(n)) exact.set(n, []); exact.get(n).push(k); }
  }
  reverse[lang] = { exact, patterns };
}
function keyFor(lang, text) {
  const n = norm(text); const hit = reverse[lang].exact.get(n);
  if (hit) return hit.find((k) => !/^(common|status)\./.test(k)) ?? hit[0];
  for (const [re, k] of reverse[lang].patterns) if (re.test(n)) return k;
  return null;
}
// CHECK words from docs/GLOSSARY.md: any table row whose confidence cell starts with CHECK
const checkTerms = { fr: new Set(), rw: new Set() };
for (const line of fs.readFileSync(path.join(root, 'docs/GLOSSARY.md'), 'utf8').split('\n')) {
  if (!line.startsWith('|')) continue;
  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  if (cells.length < 6 || !cells.slice(4).some((c) => /^CHECK/.test(c))) continue;
  for (const [i, lang] of [[2, 'fr'], [3, 'rw']]) {
    for (const t of cells[i].split(/\s\/\s|;|,/)) { const w = norm(t.replace(/`/g, '')); if (w.length >= 4 && !/^(see|none|n\/a)/.test(w)) checkTerms[lang].add(w); }
  }
}
const hasCheckTerm = (lang, text) => { const n = norm(text); for (const w of checkTerms[lang]) if (n.includes(w)) return w; return null; };

// ---- browser ----
const VIEWS = [{ w: 390, h: 844, tag: '390' }, { w: 1440, h: 900, tag: '1440' }];
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'shots'), { recursive: true });
const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox'] });
const result = []; // { page, lang, shots: {390,1440}, strings: [text] }

async function visibleStrings(page) {
  return page.evaluate(() => {
    const out = new Set();
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('script,style,noscript,[hidden],[aria-hidden="true"] .sr-only-never'); };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const t = n.nodeValue.replace(/\s+/g, ' ').trim(); const el = n.parentElement;
      if (t.length < 2 || !el || !/[A-Za-z\u00C0-\u017F]/.test(t) || !vis(el)) continue;
      out.add(t);
    }
    for (const el of document.querySelectorAll('[placeholder],[aria-label],[title],img[alt]')) {
      if (!vis(el)) continue;
      for (const a of ['placeholder', 'aria-label', 'title', 'alt']) { const v = (el.getAttribute(a) || '').replace(/\s+/g, ' ').trim(); if (v.length > 1 && /[A-Za-z\u00C0-\u017F]/.test(v)) out.add(v); }
    }
    return [...out];
  });
}

let quality = 62;
for (const lang of LANGS) {
  for (const c of selected) {
    const shots = {}; let strings = [];
    for (const v of VIEWS) {
      const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, locale: lang, reducedMotion: 'reduce', timezoneId: 'Africa/Kigali' });
      await ctx.addInitScript(([l, ls]) => {
        localStorage.setItem('language', l); localStorage.setItem('i18nextLng', l);
        for (const [k, val] of Object.entries(ls || {})) localStorage.setItem(k, typeof val === 'string' ? val : JSON.stringify(val));
      }, [lang, c.localStorage]);
      if (c.role) {
        const user = { ...c.user, role: c.role };
        const t = tok({ sub: user.id, email: user.email, role: c.role, isVerified: true, pharmacyStatus: 'APPROVED', hospitalId: user.hospitalId, status: user.status || 'ACTIVE' });
        const host = new URL(BASE).hostname;
        await ctx.addCookies(['accessToken', 'refreshToken'].map((name) => ({ name, value: t, domain: host, path: '/' })).concat([
          { name: 'userRole', value: c.role, domain: host, path: '/' }, { name: 'user', value: JSON.stringify(user), domain: host, path: '/' }]));
      }
      await ctx.clock.setFixedTime(NOW);
      const page = await ctx.newPage();
      await page.route(`${API_ORIGIN}/**`, (route) => {
        const req = route.request(); const url = new URL(req.url()); const p = url.pathname.replace(/^\/api/, '');
        const cors = { 'access-control-expose-headers': 'X-Total-Count, X-Next-Cursor', 'access-control-allow-origin': req.headers().origin || '*', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        const hit = (c.api || []).find(([re, , m]) => re.test(p) && (!m || m === req.method()));
        if (!hit) return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '[]' });
        const body = typeof hit[1] === 'function' ? hit[1](url, req) : hit[1];
        if (body && typeof body === 'object' && '__body' in body) return route.fulfill({ status: 200, contentType: 'application/json', headers: { ...cors, ...body.__headers }, body: JSON.stringify(body.__body) });
        return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
      });
      try { await page.goto(BASE + c.path, { waitUntil: 'networkidle', timeout: 45000 }); } catch { /* keep what loaded */ }
      try { if (c.prepare && c.shotPrepare !== false) await c.prepare(page); } catch { /* a mocked flow may not apply to a review shot */ }
      await page.waitForTimeout(600);
      const png = await page.screenshot({ fullPage: false });
      const file = `${c.name}__${lang}__${v.tag}.webp`;
      await sharp(png).webp({ quality }).toFile(path.join(OUT, 'shots', file));
      shots[v.tag] = `shots/${file}`;
      if (v.tag === '1440') strings = await visibleStrings(page);
      await ctx.close();
    }
    result.push({ c, lang, shots, strings });
    console.log(`${lang} ${c.name}: ${strings.length} strings`);
  }
}
await browser.close();

// ---- rows ----
const csvEsc = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
const rows = []; const perPage = new Map();
for (const r of result) {
  if (r.lang !== 'rw' && LANGS.includes('rw')) continue; // strings come from the main review language
  const lang = r.lang; const list = [];
  for (const text of r.strings) {
    const key = keyFor(lang, text);
    let en = '', fr = '', rw = '', status = 'OK';
    if (key) {
      en = D.en[key] ?? ''; fr = D.fr[key] ?? ''; rw = D.rw[key] ?? '';
      if (lang === 'rw' && norm(rw) === norm(en) && /[a-z]{4,}/i.test(en) && !/^[\d\s.,:/·%+-]+$/.test(en)) status = 'CHECK';
      const term = hasCheckTerm('rw', rw) || hasCheckTerm('fr', fr);
      if (term) status = 'CHECK';
    } else { status = 'DATA'; }
    const row = { key: key ?? '', en, fr, rw: key ? rw : (lang === 'rw' ? text : ''), portal: r.c.portal, page: r.c.page, status, text };
    list.push(row); rows.push(row);
  }
  perPage.set(r.c.name, list);
}
fs.writeFileSync(path.join(OUT, 'strings.csv'), '\uFEFF' + ['key,en,fr,rw,portal,page,status,reviewer_note', ...rows.map((r) => [r.key, r.en, r.fr, r.rw, r.portal, r.page, r.status, ''].map(csvEsc).join(','))].join('\n'));

// ---- index.html ----
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const byName = new Map(); for (const r of result) { const e = byName.get(r.c.name) ?? { c: r.c, langs: {} }; e.langs[r.lang] = r; byName.set(r.c.name, e); }
const nCheck = rows.filter((r) => r.status === 'CHECK').length;
let html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Evuze language review pack</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;background:#FAF7F2;color:#1B211C}header,section{padding:16px 24px}h1{font:600 26px Georgia,serif;margin:0 0 4px}h2{font:600 22px Georgia,serif;border-top:2px solid #B08A3E;margin:32px 0 8px;padding-top:12px}h3{margin:20px 0 6px;font-size:17px}
.muted{color:#5B6670}.shots{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap}.shots img{border:1px solid #d8d2c4;background:#fff}.s390{width:260px}.s1440{width:620px;max-width:100%}
table{border-collapse:collapse;width:100%;font-size:14px;margin:8px 0}th,td{border:1px solid #d8d2c4;padding:4px 8px;vertical-align:top;text-align:left}th{background:#EFE9DC;position:sticky;top:0}.CHECK{background:#F6E7C4}.DATA{color:#5B6670}details{margin:6px 0}summary{cursor:pointer;font-weight:600}nav a{margin-right:12px}</style></head><body>
<header><h1>Evuze language review pack</h1><p class="muted">Generated ${new Date().toISOString().slice(0, 10)}. Screenshots use invented demo data. Languages: ${LANGS.join(', ')}. ${rows.length} strings, ${nCheck} marked CHECK.
Mark up <b>strings.csv</b> (column <i>reviewer_note</i>). Status: CHECK = a word the glossary is unsure about, or Kinyarwanda equal to English; DATA = text that comes from the data, not a translation.</p>
<nav>${PORTALS.map(([id, label]) => `<a href="#${id}">${esc(label)}</a>`).join('')}</nav></header>`;
for (const [id, label] of PORTALS) {
  const mine = [...byName.values()].filter((e) => e.c.portal === id);
  if (!mine.length) continue;
  html += `<section id="${id}"><h2>${esc(label)}</h2>`;
  for (const e of mine) {
    html += `<h3>${esc(e.c.page)}</h3>`;
    for (const lang of LANGS) {
      const r = e.langs[lang]; if (!r) continue;
      html += `<details${lang === LANGS[0] ? ' open' : ''}><summary>${lang.toUpperCase()} screens</summary><div class="shots"><img class="s390" loading="lazy" src="${r.shots['390']}" alt="${esc(e.c.name)} ${lang} 390"><img class="s1440" loading="lazy" src="${r.shots['1440']}" alt="${esc(e.c.name)} ${lang} 1440"></div></details>`;
    }
    const list = perPage.get(e.c.name) ?? [];
    html += `<details><summary>Strings on this page (${list.length})</summary><table><tr><th>English</th><th>Français</th><th>Kinyarwanda</th><th>Status</th><th>Key</th></tr>${list.map((r) => `<tr class="${r.status}"><td>${esc(r.en)}</td><td>${esc(r.fr)}</td><td>${esc(r.rw || r.text)}</td><td>${r.status}</td><td class="muted">${esc(r.key)}</td></tr>`).join('')}</table></details>`;
  }
  html += '</section>';
}
fs.writeFileSync(path.join(OUT, 'index.html'), html + '</body></html>');

// ---- size guard ----
const size = (d) => fs.readdirSync(d, { withFileTypes: true }).reduce((n, f) => n + (f.isDirectory() ? size(path.join(d, f.name)) : fs.statSync(path.join(d, f.name)).size), 0);
const mb = size(OUT) / 1048576;
console.log(`pack: ${OUT}\n${selected.length} pages, ${rows.length} strings (${nCheck} CHECK), ${mb.toFixed(1)} MB`);
if (mb > MAX_MB) { console.error(`over ${MAX_MB} MB: lower the WebP quality in this script or use --only`); process.exit(1); }
