import { redactText, routeTemplate, scrubBreadcrumb, scrubEvent, tagFromApiError } from '@/lib/sentryScrub';

describe('routeTemplate', () => {
  it('drops query and hash and turns ids into :id', () => {
    expect(routeTemplate('https://api.test/api/orders/9f2a1c3e-7b4d-4e0a-9f61-2c8d5a7b1e34?email=a@b.rw#x')).toBe('https://api.test/api/orders/:id');
    expect(routeTemplate('/patient/appointments/12345/notes')).toBe('/patient/appointments/:id/notes');
    expect(routeTemplate('/users/jane.doe%40mail.rw')).toBe('/users/:email');
    expect(routeTemplate('/system-admin/health')).toBe('/system-admin/health');
  });
});

describe('redactText', () => {
  it('replaces e-mails, phones and national ids', () => {
    const out = redactText('mail jane@example.org phone +250 788 123 456 or 0788123456 id 1199880012345678 ok');
    expect(out).not.toMatch(/jane|788|1199880012345678/);
    expect(out).toContain('[email]');
    expect(out).toContain('[phone]');
    expect(out).toContain('[id]');
    expect(redactText('Order failed after 3 retries (code 502)')).toBe('Order failed after 3 retries (code 502)');
  });
});

describe('scrubEvent', () => {
  const dirty = () => ({
    message: 'failed for jane@example.org',
    transaction: '/patient/orders/12345678',
    user: { id: 'u-1', email: 'jane@example.org', ip_address: '1.2.3.4', username: 'jane' },
    request: {
      url: 'https://app.test/patient/orders/12345678?name=Jane&phone=0788123456',
      query_string: 'name=Jane',
      data: { password: 'x' },
      cookies: { accessToken: 'abc' },
      headers: { Authorization: 'Bearer abc', Cookie: 'a=b', 'User-Agent': 'UA/1' },
    },
    exception: { values: [{ type: 'Error', value: 'bad 0788123456' }] },
    breadcrumbs: [{ message: 'to jane@example.org', data: { url: '/api/orders/99999999?x=1', body: 'secret' } }],
    extra: { email: 'jane@example.org', note: 'call 0788123456', nested: { token: 't' } },
    tags: { who: 'jane@example.org' },
    spans: [{ description: 'GET /api/orders/99999999?x=1', data: { 'http.query': '?x=1', 'http.url': '/api/orders/99999999?x=1' } }],
  });
  it('removes bodies, cookies, credentials, queries and personal text on every runtime', () => {
    const e: any = scrubEvent(dirty());
    expect(e.request.data).toBeUndefined();
    expect(e.request.cookies).toBeUndefined();
    expect(e.request.query_string).toBeUndefined();
    expect(e.request.headers).toEqual({ 'User-Agent': 'UA/1' });
    expect(e.request.url).toBe('https://app.test/patient/orders/:id');
    expect(e.transaction).toBe('/patient/orders/:id');
    expect(e.user).toEqual({ id: 'u-1' });
    expect(e.exception.values[0].value).toBe('bad [phone]');
    expect(e.breadcrumbs[0].data.body).toBeUndefined();
    expect(e.breadcrumbs[0].data.url).toBe('/api/orders/:id');
    expect(e.extra).toEqual({ email: '[Filtered]', note: 'call [phone]', nested: { token: '[Filtered]' } });
    expect(e.tags.who).toBe('[email]');
    expect(e.spans[0].data['http.query']).toBeUndefined();
    expect(e.spans[0].description).not.toMatch(/\?/);
    expect(JSON.stringify(e)).not.toMatch(/jane|0788123456|Bearer|accessToken/);
  });
  it('drops the user when there is no opaque id, and never throws', () => {
    const e: any = scrubEvent({ user: { email: 'a@b.rw' } });
    expect(e.user).toBeUndefined();
    expect(() => scrubEvent({ breadcrumbs: [null, 5], spans: [null] } as any)).not.toThrow();
    expect(scrubBreadcrumb(null)).toBeNull();
  });
});

describe('tagFromApiError', () => {
  it('tags request id, status and route template from a failed API call', () => {
    const ev: any = { tags: {} };
    tagFromApiError(ev, { originalException: { response: { status: 500, headers: { 'x-request-id': 'req-1234abcd' } }, config: { method: 'get', url: 'https://api.test/api/orders/12345678?x=1' } } });
    expect(ev.tags).toEqual({ requestId: 'req-1234abcd', 'http.status': '500', 'api.route': 'GET https://api.test/api/orders/:id' });
  });
  it('falls back to the body correlationId and ignores junk ids', () => {
    const a: any = {};
    tagFromApiError(a, { originalException: { response: { status: 502, headers: {}, data: { correlationId: 'corr-9999aaaa' } } } });
    expect(a.tags.requestId).toBe('corr-9999aaaa');
    const b: any = {};
    tagFromApiError(b, { originalException: { response: { status: 500, headers: { 'x-request-id': 'bad id <x>' } } } });
    expect(b.tags.requestId).toBeUndefined();
    expect(() => tagFromApiError({}, undefined)).not.toThrow();
  });
});
