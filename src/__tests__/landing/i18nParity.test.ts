import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

describe('landing dictionary', () => {
  const keys = Object.keys(en.landing);
  test.each([['fr', fr], ['rw', rw]] as const)('%s has every landing key and no em dashes', (_n, dict) => {
    const d = dict.landing as Record<string, string>;
    expect(keys.filter((k) => !(k in d))).toEqual([]);
    for (const k of keys) {
      expect(typeof d[k]).toBe('string');
      expect(d[k]).not.toMatch(/[—–]/);
    }
  });
  test('en has no em dashes', () => {
    for (const v of Object.values(en.landing)) expect(v).not.toMatch(/[—–]/);
  });
});
