import { en } from '@/lib/i18n/en';

/** react-i18next stand-in that resolves keys against the real English dictionary and fills {{vars}}. */
export function translate(key: string, opts?: string | Record<string, unknown>): string {
  const vars = typeof opts === 'object' && opts ? opts : {};
  const look = (k: string) => k.split('.').reduce<unknown>((acc, part) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[part] : undefined), en);
  // i18next plural forms: key_one / key_other when a count is given (English rules).
  const found = typeof vars.count === 'number' ? (look(`${key}_${vars.count === 1 ? 'one' : 'other'}`) ?? look(key)) : look(key);
  const text = typeof found === 'string' ? found : typeof opts === 'string' ? opts : typeof vars.defaultValue === 'string' ? vars.defaultValue : key;
  return text.replace(/\{\{(\w+)\}\}/g, (_, n: string) => String(vars[n] ?? ''));
}

