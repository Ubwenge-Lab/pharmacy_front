import { en } from '@/lib/i18n/en';

/** react-i18next stand-in that resolves keys against the real English dictionary and fills {{vars}}. */
export function translate(key: string, opts?: string | Record<string, unknown>): string {
  const vars = typeof opts === 'object' && opts ? opts : {};
  const found = key.split('.').reduce<unknown>((acc, part) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[part] : undefined), en);
  const text = typeof found === 'string' ? found : typeof opts === 'string' ? opts : typeof vars.defaultValue === 'string' ? vars.defaultValue : key;
  return text.replace(/\{\{(\w+)\}\}/g, (_, n: string) => String(vars[n] ?? ''));
}

