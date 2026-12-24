import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

// Owner rule: the UI never names a payment provider (cash and neutral wording only).
const BANNED = /flutterwave|momo|\bmtn\b|airtel|stripe|paypal|pesapal|mastercard|\bvisa\b/i;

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
