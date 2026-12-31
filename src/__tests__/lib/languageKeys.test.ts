describe('language keys stay in step', () => {
  beforeEach(() => { localStorage.clear(); jest.resetModules(); });

  test('any language change is mirrored into the "language" key and wins over a stale value', async () => {
    localStorage.setItem('language', 'en');
    const { default: i18n } = await import('@/lib/i18n');
    await i18n.changeLanguage('rw');
    expect(localStorage.getItem('language')).toBe('rw');
    expect(localStorage.getItem('i18nextLng')).toBe('rw');
  });
});
