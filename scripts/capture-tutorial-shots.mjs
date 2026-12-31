#!/usr/bin/env node
/**
 * Captures the screenshots used by the /how-it-works tutorial.
 *
 *   node scripts/capture-tutorial-shots.mjs [--base http://localhost:3950] [--lang en,fr,rw] [--track patient,pharmacy,hospital] [--out public/tutorial] [--only patient/1]
 *
 * It needs a running build (`npm run build && npx next start -p 3950`) and talks to NO real API: every request to the API origin
 * (default http://localhost:4000) is answered from scripts/tutorial/mocks.mjs, and sessions are fake cookies (the web app only
 * decodes the token, the back-end is what verifies it). Names, prices and dates are invented demo data. Cash only: no payment
 * provider appears on any captured screen.
 *
 * Output: public/tutorial/<lang>/<track>/<n>.webp, captured at 2x device pixel ratio, then re-encoded with sharp (installed
 * with Next.js) to WebP at the highest quality that keeps each file under MAX_KB. Re-run after UI changes and commit the result.
 *
 * Env: CHROME_PATH=/path/to/chrome to use a specific browser; API_ORIGIN to change the mocked API origin.
 */
import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { SCREENS } from './tutorial/screens.mjs';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : def;
};
const BASE = arg('base', 'http://localhost:3950');
const LANGS = arg('lang', 'en,fr,rw').split(',');
const TRACKS = arg('track', 'patient,pharmacy,hospital').split(',');
const OUT = path.resolve(arg('out', 'public/tutorial'));
const ONLY = arg('only', '');
const API_ORIGIN = process.env.API_ORIGIN || 'http://localhost:4000';
const MAX_KB = 60;

const FIXED_NOW = new Date('2026-12-28T07:00:00Z'); // every shot is taken at this fixed moment so dates never drift
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const fakeToken = (claims) => ['e30', b64({ exp: Math.floor(FIXED_NOW.getTime() / 1000) + 86400, ...claims }), 'sig'].join('.');

async function toWebp(png, file) {
  let q = 82;
  let buf;
  for (; q >= 30; q -= 6) {
    buf = await sharp(png).webp({ quality: q, effort: 5 }).toBuffer();
    if (buf.length <= MAX_KB * 1024) break;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  return { kb: Math.round(buf.length / 102.4) / 10, q };
}

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
let total = 0;
const sizes = {};
for (const lang of LANGS) {
  for (const track of TRACKS) {
    const screens = SCREENS[track] || [];
    for (let i = 0; i < screens.length; i++) {
      const n = i + 1;
      if (ONLY && ONLY !== `${track}/${n}`) continue;
      const s = screens[i];
      const ctx = await browser.newContext({ viewport: s.viewport || { width: 390, height: 780 }, deviceScaleFactor: s.scale || 2, locale: lang, reducedMotion: 'reduce', timezoneId: 'Africa/Kigali' });
      await ctx.addInitScript(([l, ls]) => {
        localStorage.setItem('language', l);
        for (const [k, v] of Object.entries(ls || {})) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
      }, [lang, s.localStorage]);
      if (s.role) {
        const user = { ...s.user, role: s.role };
        const tok = fakeToken({ sub: user.id, email: user.email, role: s.role, isVerified: true, pharmacyStatus: 'APPROVED', hospitalId: user.hospitalId, status: 'ACTIVE' });
        const host = new URL(BASE).hostname;
        await ctx.addCookies([
          { name: 'accessToken', value: tok, domain: host, path: '/' },
          { name: 'refreshToken', value: tok, domain: host, path: '/' },
          { name: 'userRole', value: s.role, domain: host, path: '/' },
          { name: 'user', value: JSON.stringify(user), domain: host, path: '/' },
        ]);
      }
      await ctx.clock.setFixedTime(FIXED_NOW);
      const page = await ctx.newPage();
      const missing = [];
      await page.route(`${API_ORIGIN}/**`, (route) => {
        const req = route.request();
        const url = new URL(req.url());
        const p = url.pathname.replace(/^\/api/, '');
        const hit = (s.api || []).find(([re, , method]) => re.test(p) && (!method || method === req.method()));
        const cors = { 'access-control-allow-origin': req.headers().origin || '*', 'access-control-allow-credentials': 'true', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
        if (!hit) {
          missing.push(`${req.method()} ${p}`);
          return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '[]' });
        }
        const body = typeof hit[1] === 'function' ? hit[1](url) : hit[1];
        return route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
      });
      await page.goto(BASE + s.path, { waitUntil: 'networkidle' });
      if (s.prepare) await s.prepare(page, lang);
      await page.waitForTimeout(500);
      // Never let a toast, the dev overlay or a focus ring end up in a shot.
      await page.addStyleTag({ content: '[data-nextjs-toast],nextjs-portal,div[style*="9999"],.Toastify,[role="status"][aria-live]{display:none!important} *{caret-color:transparent!important}' });
      const png = await page.screenshot({ type: 'png', clip: s.clip });
      const file = path.join(OUT, lang, track, `${n}.webp`);
      const r = await toWebp(png, file);
      const meta = await sharp(png).metadata();
      (sizes[track] ||= [])[i] = { w: meta.width, h: meta.height };
      total += r.kb;
      console.log(`${lang}/${track}/${n}.webp  ${r.kb} KB (q${r.q})${missing.length ? '  unmocked: ' + [...new Set(missing)].join(', ') : ''}`);
      await ctx.close();
    }
  }
}
await browser.close();
// Intrinsic sizes (for width/height attributes, so the images never shift the layout) are the same in every language.
if (!process.argv.includes('--only')) {
  const f = path.resolve('src/lib/tutorial/shotSizes.json');
  const prev = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  fs.writeFileSync(f, JSON.stringify({ ...prev, ...sizes }, null, 2) + '\n');
}
console.log(`total ${Math.round(total)} KB`);
