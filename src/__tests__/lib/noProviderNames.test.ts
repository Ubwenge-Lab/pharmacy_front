import fs from 'fs';
import path from 'path';
import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

// Owner rule: the UI never names a payment provider (cash and neutral wording only).
const BANNED =
  /flutterwave|mobile.?money|momo|\bmtn\b|airtel|m-?pesa|tigo|stripe|paypal|pesapal|mastercard|\bvisa\b/i;

function leaves(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
  }
  return [];
}

describe.each([['en', en], ['fr', fr], ['rw', rw]])('%s strings', (_name, bundle) => {
  it('never name a payment provider', () => {
    const hits = leaves(bundle).filter(([, text]) => BANNED.test(text));
    expect(hits).toEqual([]);
  });
});

// Source scan: every UI file under src. API enum values and constants are the only allowed
// mentions, so they are stripped before the check (the screen never shows them).
const API_VALUES = /MTN_MOMO|AIRTEL_MONEY|MOBILE_MONEY|FLUTTERWAVE|mtn_momo|airtel_money/g;
const SKIP_FILES = new Set(['src/types/api.generated.ts']);

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(full);
    return /\.(ts|tsx|css)$/.test(e.name) ? [full] : [];
  });
}

describe('UI source', () => {
  it('never names a payment provider or network', () => {
    const root = path.resolve(__dirname, '../../..');
    const hits = walk(path.join(root, 'src'))
      .filter((f) => !SKIP_FILES.has(path.relative(root, f).split(path.sep).join('/')))
      .filter((f) => BANNED.test(fs.readFileSync(f, 'utf8').replace(API_VALUES, '')))
      .map((f) => path.relative(root, f));
    expect(hits).toEqual([]);
  });
});
