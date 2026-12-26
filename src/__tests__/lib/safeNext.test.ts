import { safeNextPath, withNext } from '@/lib/safeNext';
import { scrubGuestUrl, scrubSentryEvent } from '@/lib/guestPrivacy';

describe('safeNextPath', () => {
  test.each([
    ['/find', '/find'],
    ['/find/branch/abc-123', '/find/branch/abc-123'],
    ['/find/branch/abc?x=1#frag', '/find/branch/abc?x=1'],
    ['/patient/orders', '/patient/orders'],
  ])('accepts same-origin %s', (input, out) => {
    expect(safeNextPath(input)).toBe(out);
  });

  test.each([
    'https://evil.example/find',
    'http://evil.example',
    '//evil.example/find',
    '///evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    'javascript:alert(1)',
    'data:text/html,hi',
    'find/branch/1',
    '/find/../../etc',
    '/finder',
    '/login',
    '/super-admin/dashboard',
    '/find\r\nSet-Cookie: a=b',
    '/find\t//evil.example',
    '',
    null,
    undefined,
    42,
  ])('rejects %p', (input) => {
    expect(safeNextPath(input as unknown)).toBeNull();
  });

  test('rejects very long values', () => {
    expect(safeNextPath('/find/' + 'a'.repeat(400))).toBeNull();
  });

  test('withNext only appends a validated path', () => {
    expect(withNext('/login', '/find/branch/1')).toBe('/login?next=%2Ffind%2Fbranch%2F1');
    expect(withNext('/login', 'https://evil.example')).toBe('/login');
    expect(withNext('/signup', null)).toBe('/signup');
  });
});

describe('guest URL scrubbing', () => {
  test('strips query from guest search URLs only', () => {
    expect(scrubGuestUrl('https://api.x/api/availability/public?q=insulin&lat=-1.94&lng=30.06')).toBe(
      'https://api.x/api/availability/public',
    );
    expect(scrubGuestUrl('https://api.x/api/medications/suggest?q=par')).toBe('https://api.x/api/medications/suggest');
    expect(scrubGuestUrl('https://api.x/api/orders?page=2')).toBe('https://api.x/api/orders?page=2');
  });

  test('scrubs request, breadcrumbs and spans of an event', () => {
    const ev = scrubSentryEvent({
      request: { url: 'https://api.x/api/availability/public?q=a&lat=1&lng=2', query_string: 'q=a&lat=1&lng=2' },
      breadcrumbs: [{ data: { url: 'https://api.x/api/availability/public?q=a&lat=1&lng=2' } }],
      spans: [{ description: 'GET https://api.x/api/availability/public?q=a&lat=1&lng=2', data: { 'http.url': 'https://api.x/api/availability/public?lat=1' } }],
    });
    const json = JSON.stringify(ev);
    expect(json).not.toMatch(/lat=|lng=|q=a/);
  });
});
