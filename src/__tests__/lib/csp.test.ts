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

  it('allows JaaS (8x8.vc) for the room script and frame only, nothing else', () => {
    expect(directive(csp, 'script-src')).toContain('https://8x8.vc');
    expect(directive(csp, 'frame-src')).toContain('https://8x8.vc');
    for (const name of ['connect-src', 'img-src', 'style-src', 'default-src', 'media-src']) {
      expect(directive(csp, name)).not.toContain('8x8.vc');
    }
  });

  it('falls back to the local API when no URL is configured', () => {
    expect(directive(buildCsp({ isProd: true }), 'connect-src')).toContain('http://localhost:4000');
  });

  it('lets signed upload previews (R2, or a configured host) load as images', () => {
    expect(directive(csp, 'img-src')).toContain('https://*.r2.cloudflarestorage.com');
    const custom = buildCsp({ ...base, previewOrigin: 'https://files.example.test/x' });
    expect(directive(custom, 'img-src')).toContain('https://files.example.test');
    expect(directive(custom, 'connect-src')).not.toContain('files.example.test');
  });
});
