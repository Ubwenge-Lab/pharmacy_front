import fs from 'fs';
import path from 'path';
import { TRACKS, TRACK_IDS, ADMIN_STEP_IDS, STEP_TRACK, shotSrc, normaliseLang, type Lang } from '@/lib/tutorial/tracks';
import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

const DICTS = { en, fr, rw } as const;
const LANGS: Lang[] = ['en', 'fr', 'rw'];
const PUBLIC = path.join(process.cwd(), 'public');
const PROVIDERS = /mtn|momo|airtel|mobile money|visa|mastercard|paypal|stripe|flutterwave|paypack/i;

describe('tutorial tracks', () => {
  test('three tracks with 4 to 6 steps each and globally unique step ids', () => {
    expect(TRACK_IDS).toEqual(['patient', 'pharmacy', 'hospital']);
    const ids: string[] = [];
    for (const t of TRACK_IDS) {
      expect(TRACKS[t].length).toBeGreaterThanOrEqual(4);
      expect(TRACKS[t].length).toBeLessThanOrEqual(6);
      ids.push(...TRACKS[t].map((s) => s.id));
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(STEP_TRACK.till).toBe('pharmacy');
    expect(STEP_TRACK.book).toBe('patient');
  });

  test('tap rings sit inside the screenshot and sizes are real', () => {
    for (const t of TRACK_IDS) {
      for (const s of TRACKS[t]) {
        expect(s.tap.x).toBeGreaterThan(0);
        expect(s.tap.x).toBeLessThan(100);
        expect(s.tap.y).toBeGreaterThan(0);
        expect(s.tap.y).toBeLessThan(100);
        expect(s.w).toBeGreaterThan(300);
        expect(s.h).toBeGreaterThan(300);
      }
    }
  });

  test.each(LANGS)('every step has a %s screenshot (WebP, at most 60 KB) and captions', (lang) => {
    const dict = DICTS[lang].howto as unknown as { steps: Record<string, { t: string; b: string; a: string }> };
    let total = 0;
    for (const t of TRACK_IDS) {
      for (const s of TRACKS[t]) {
        const file = path.join(PUBLIC, shotSrc(lang, t, s.shot));
        expect(fs.existsSync(file)).toBe(true);
        const bytes = fs.statSync(file).size;
        total += bytes;
        expect(bytes).toBeLessThanOrEqual(60 * 1024);
        expect(fs.readFileSync(file).subarray(8, 12).toString()).toBe('WEBP');
        const c = dict.steps[s.id];
        expect(c.t.length).toBeGreaterThan(2);
        expect(c.b.length).toBeGreaterThan(10);
        expect(c.a.length).toBeGreaterThan(10);
      }
    }
    expect(total).toBeLessThanOrEqual(900 * 1024);
  });

  test.each(LANGS)('the admin guide has four text-only steps with captions in %s and needs no screenshot', (lang) => {
    expect(ADMIN_STEP_IDS).toHaveLength(4);
    const dict = DICTS[lang].howto as unknown as { steps: Record<string, { t: string; b: string }> };
    for (const id of ADMIN_STEP_IDS) {
      expect(STEP_TRACK[id]).toBe('admin');
      expect(dict.steps[id].t.length).toBeGreaterThan(2);
      expect(dict.steps[id].b.length).toBeGreaterThan(20);
    }
    expect(Object.keys(TRACKS)).not.toContain('admin');
  });

  test('copy has no em dashes, never names a payment provider, and fr/rw have every key', () => {
    const enFlat = flat(en.howto);
    for (const lang of LANGS) {
      const f = flat(DICTS[lang].howto);
      expect(Object.keys(enFlat).filter((k) => !(k in f))).toEqual([]);
      for (const v of Object.values(f)) {
        expect(v).not.toMatch(/[—–]/);
        expect(v).not.toMatch(PROVIDERS);
      }
    }
  });

  test('normaliseLang falls back to English', () => {
    expect(normaliseLang('fr-FR')).toBe('fr');
    expect(normaliseLang('rw')).toBe('rw');
    expect(normaliseLang('de')).toBe('en');
    expect(normaliseLang(undefined)).toBe('en');
  });

  test('the till steps show Cash only (screenshot script removes the other payment buttons)', () => {
    const script = fs.readFileSync(path.join(process.cwd(), 'scripts/tutorial/screens.mjs'), 'utf8');
    expect(script).toMatch(/cashOnly/);
    expect(fs.readFileSync(path.join(process.cwd(), 'scripts/tutorial/mocks.mjs'), 'utf8')).not.toMatch(PROVIDERS);
  });
});

function flat(o: unknown, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
    if (typeof v === 'string') out[prefix + k] = v;
    else Object.assign(out, flat(v, `${prefix}${k}.`));
  }
  return out;
}
