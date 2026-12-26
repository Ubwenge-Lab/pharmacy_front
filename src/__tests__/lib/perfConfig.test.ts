import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

describe('i18n lazy languages', () => {
  test('English is bundled; French and Kinyarwanda load on demand', async () => {
    jest.resetModules();
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const i18n = require('@/lib/i18n').default;
    await i18n.changeLanguage('en');
    expect(i18n.hasResourceBundle('fr', 'translation')).toBe(false);
    expect(i18n.hasResourceBundle('rw', 'translation')).toBe(false);
    await i18n.changeLanguage('fr');
    expect(i18n.hasResourceBundle('fr', 'translation')).toBe(true);
    expect(i18n.t('common.loading')).toBe(fr.common.loading);
    await i18n.changeLanguage('rw-RW');
    expect(i18n.t('common.loading')).toBe(rw.common.loading);
    await i18n.changeLanguage('en');
    expect(i18n.t('common.loading')).toBe('Loading...');
  });
});
