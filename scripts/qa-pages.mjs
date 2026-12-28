#!/usr/bin/env node
/**
 * Browser QA over a running build with the API mocked (no real back-end, no network).
 *
 *   node scripts/qa-pages.mjs --base http://localhost:3900 --cases scripts/qa/cases-staff.mjs [--out /tmp/qa] [--only <regex on case name>] [--lang en]
 *
 * For every case and for 390x844 and 1440x900 it records: axe serious/critical violations, CSP violations,
 * uncaught page errors, console errors, unmocked API calls, and (optionally) a screenshot.
 * A case: { name, role, user, claims?, path, api: [[regex, body|fn, method?]], localStorage?, prepare?(page), shot? }.
 * Env: QA_TAP=1 (controls under 44 px fail), QA_CONSOLE=1 (console errors from our own origin fail), QA_FULL=1 (full-page screenshots), QA_SHOT_ON_FAIL=1 (screenshot only views with issues),
 * QA_CLIP=1 (report clipped text), CHROME_PATH (a binary, or "bundled" for Playwright's own Chromium), API_ORIGIN.
 * Env (legacy line): CHROME_PATH (default /usr/bin/google-chrome if present), API_ORIGIN (default http://localhost:4000).
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const BASE = arg('base', 'http://localhost:3900');
const OUT = path.resolve(arg('out', '/tmp/qa'));
const ONLY = arg('only', '');
const LANG = arg('lang', 'en');
const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:4000';
// CHROME_PATH=bundled forces the Chromium that `npx playwright install chromium` downloads (what CI uses).
const chrome = process.env.CHROME_PATH === 'bundled' ? undefined : process.env.CHROME_PATH || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const NOW = new Date('2026-12-28T07:00:00Z');
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const tok = (c) => ['e30', b64({ exp: Math.floor(NOW.getTime() / 1000) + 86400, ...c }), 'sig'].join('.');
const axeSrc = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const { CASES } = await import(pathToFileURL(path.resolve(arg('cases'))).href);
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: chrome, args: ['--no-sandbox'] });
const VIEWS = [{ w: 390, h: 844, tag: '390' }, { w: 1440, h: 900, tag: '1440' }];
let bad = 0;
for (const c of CASES) {
  if (ONLY && !new RegExp(ONLY).test(c.name)) continue;
  for (const v of VIEWS) {
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, locale: LANG, reducedMotion: 'reduce', timezoneId: arg('tz', 'Africa/Kigali') });
    await ctx.addInitScript(([l, ls]) => {
      localStorage.setItem('language', l);
      for (const [k, val] of Object.entries(ls || {})) localStorage.setItem(k, typeof val === 'string' ? val : JSON.stringify(val));
      window.__csp = [];
      document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
    }, [LANG, c.localStorage]);
    if (c.role) {
      const user = { ...c.user, role: c.role };
      const t = tok({ sub: user.id, email: user.email, role: c.role, isVerified: true, pharmacyStatus: 'APPROVED', hospitalId: user.hospitalId, status: user.status || 'ACTIVE', ...(c.claims || {}) });
      const host = new URL(BASE).hostname;
      await ctx.addCookies(['accessToken', 'refreshToken'].map((name) => ({ name, value: t, domain: host, path: '/' })).concat([
        { name: 'userRole', value: c.role, domain: host, path: '/' }, { name: 'user', value: JSON.stringify(user), domain: host, path: '/' }]));
    }
    await ctx.clock.setFixedTime(NOW);
    const page = await ctx.newPage();
    const missing = new Set(); const errs = []; const consoleErrs = [];
    page.on('pageerror', (e) => errs.push(String(e.stack).split('\n').slice(0, 5).join(' | ').slice(0, 500)));
    const ownConsoleErrs = [];
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      consoleErrs.push(m.text().slice(0, 160));
      const url = m.location()?.url || '';
      if (!url || url.startsWith(BASE)) ownConsoleErrs.push(m.text().slice(0, 200)); // our own code or assets, not third parties
    });
    await page.routeWebSocket(/socket\.io/, () => {}); // realtime channel: accept and stay silent (no back-end)
    await page.route(`${API_ORIGIN}/**`, (route) => {
      const req = route.request(); const url = new URL(req.url()); const p = url.pathname.replace(/^\/api/, '');
      const cors = { 'access-control-expose-headers': 'X-Total-Count, X-Next-Cursor', 'access-control-allow-origin': req.headers().origin || '*', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const hit = (c.api || []).find(([re, , m]) => re.test(p) && (!m || m === req.method()));
      if (!hit) { missing.add(`${req.method()} ${p}`); return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '[]' }); }
      const body = typeof hit[1] === 'function' ? hit[1](url, req) : hit[1];
      // A mock may answer { __body, __headers } to add response headers (X-Total-Count, X-Next-Cursor).
      // `__status` lets a mock answer an error (for example 500) to see the failure states.
      if (body && typeof body === 'object' && '__body' in body) return route.fulfill({ status: body.__status ?? 200, contentType: 'application/json', headers: { ...cors, ...body.__headers }, body: JSON.stringify(body.__body) });
      return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
    });
    let navErr = '';
    try { await page.goto(BASE + c.path, { waitUntil: 'networkidle', timeout: 45000 }); } catch (e) { navErr = String(e.message).slice(0, 100); }
    try { if (c.prepare) await c.prepare(page); } catch (e) { navErr += ' prepare:' + String(e.message).slice(0, 100); }
    await page.waitForTimeout(500);
    const final = new URL(page.url()).pathname;
    const csp = await page.evaluate(() => window.__csp); // read before axe: axe fetches cross-origin stylesheets itself
    await page.addScriptTag({ content: axeSrc });
    const axe = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.filter((x) => x.impact === 'serious' || x.impact === 'critical').map((x) => `${x.impact}:${x.id}(${x.nodes.length}) ${x.nodes.slice(0, 2).map((n) => n.target.join('>')).join(' | ')}`)));
    const hscroll = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    // Clipped copy: elements that cut their own text (ellipsis, hidden overflow) or a control wider than its box. Report only (translations run longer).
    const clipped = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('button, a, th, td, label, span, p, h1, h2, h3, [role=tab], li')) {
        const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const cs = getComputedStyle(el); if (r.width <= 2 || el.closest('.sr-only')) continue;
        const cuts = (cs.overflow !== 'visible' || cs.overflowX !== 'visible' || cs.textOverflow === 'ellipsis') && el.scrollWidth > el.clientWidth + 1 && (el.textContent || '').trim().length > 2;
        if (cuts) out.push((el.textContent || '').trim().slice(0, 40));
        if (out.length > 5) break;
      }
      return out;
    });
    // Controls under 44 px (QA_TAP=1): links, buttons, inputs and radios that are visible and not screen-reader-only.
    // A case may set `tapTouchOnly: true` (portal shells keep a deliberate 40 px sidebar row on desktop); the check then runs at 390 only.
    const small = process.env.QA_TAP && !(c.tapTouchOnly && v.w > 500) ? await page.evaluate(() => [...document.querySelectorAll('a[href], button, input:not([type=hidden]), [role=radio]')].filter((el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !el.closest('.sr-only') && r.height < 43.5; }).map((el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30)}" ${Math.round(el.getBoundingClientRect().height)}px`).slice(0, 8)) : [];
    const file = path.join(OUT, `${c.name}-${v.tag}.png`);
    const issues = [...axe.map((a) => 'AXE ' + a), ...csp.map((x) => 'CSP ' + x), ...errs.map((x) => 'ERR ' + x), ...(hscroll ? ['HSCROLL'] : []), ...(process.env.QA_CONSOLE ? [...new Set(ownConsoleErrs)].slice(0, 3).map((x) => 'CONSOLE ' + x) : []), ...small.map((x) => 'TAP ' + x), ...(clipped.length && process.env.QA_CLIP ? clipped.map((x) => 'CLIP ' + x) : []), ...(navErr ? ['NAV ' + navErr] : []), ...(final !== c.path.split('?')[0] ? ['REDIRECT ' + final] : [])];
    if (issues.length) bad++;
    if (c.shot !== false || (issues.length && process.env.QA_SHOT_ON_FAIL)) await page.screenshot({ path: file, fullPage: !!process.env.QA_FULL }).catch(() => {});
    console.log(`${issues.length ? 'FAIL' : 'ok  '} ${c.name} @${v.tag}${issues.length ? '\n   ' + issues.join('\n   ') : ''}${consoleErrs.length ? '\n   (console) ' + [...new Set(consoleErrs)].slice(0, 3).join(' || ') : ''}${missing.size ? '\n   (unmocked) ' + [...missing].join(', ') : ''}`);
    await ctx.close();
  }
}
await browser.close();
console.log(bad ? `${bad} view(s) with issues` : 'all clean');
process.exit(bad ? 1 : 0);
