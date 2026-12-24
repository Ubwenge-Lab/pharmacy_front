import { buildCsp } from '@/lib/csp';

const base = { apiUrl: 'https://api.example.test/api', sentryDsn: 'https://k@o1.ingest.sentry.io/2', isProd: true };
const directive = (csp: string, name: string) =>
  csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';

describe('buildCsp', () => {
  const csp = buildCsp(base);

  it('locks down plugins, base, forms and framing', () => {
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(directive(csp, 'base-uri')).toBe("base-uri 'self'");
    expect(directive(csp, 'form-action')).toBe("form-action 'self'");
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
  });

  it('never allows eval in production, and only in dev', () => {
    expect(csp).not.toContain('unsafe-eval');
    expect(buildCsp({ ...base, isProd: false })).toContain("'unsafe-eval'");
  });

  it('limits connect-src to the API origin, its websocket, Sentry and self (no wildcard https:)', () => {
    const connect = directive(csp, 'connect-src');
    expect(connect).toContain('https://api.example.test');
    expect(connect).toContain('wss://api.example.test');
    expect(connect).toContain('https://*.sentry.io');
    expect(connect).not.toMatch(/\shttps:(\s|$)/);
    expect(connect).not.toMatch(/\swss:(\s|$)/);
  });

  it('allows the telemedicine frame and map hosts by name', () => {
    expect(directive(csp, 'frame-src')).toContain('https://meet.jit.si');
    expect(directive(csp, 'img-src')).toContain('https://*.tile.openstreetmap.org');
    expect(directive(csp, 'img-src')).not.toMatch(/\shttps:(\s|$)/);
  });

  it('falls back to the local API when no URL is configured', () => {
    expect(directive(buildCsp({ isProd: true }), 'connect-src')).toContain('http://localhost:4000');
  });
});
