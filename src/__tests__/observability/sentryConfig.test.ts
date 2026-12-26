const mockInit = jest.fn();
let mockInitialized = false;
jest.mock('@sentry/nextjs', () => ({
  init: (o: unknown) => { mockInitialized = true; mockInit(o); },
  isInitialized: () => mockInitialized,
  replayIntegration: jest.fn((o: unknown) => ({ name: 'Replay', o })),
  captureConsoleIntegration: jest.fn((o: unknown) => ({ name: 'Console', o })),
}));
import * as Sentry from '@sentry/nextjs';
import { clientIntegrations } from '@/lib/sentryClient';
import { buildSentryOptions, initSentry, tracesRate } from '@/lib/sentryConfig';

beforeEach(() => { mockInit.mockClear(); mockInitialized = false; });
const prod = { dsn: 'https://k@o1.ingest.sentry.io/2', environment: 'production', release: 'abc123' };

describe('init gating', () => {
  it('no DSN = nothing starts, on every runtime', () => {
    for (const r of ['client', 'server', 'edge'] as const) {
      expect(buildSentryOptions(r, { dsn: undefined })).toBeNull();
      expect(buildSentryOptions(r, { dsn: '   ' })).toBeNull();
      expect(initSentry(r, {})).toBe(false);
    }
    expect(mockInit).not.toHaveBeenCalled();
  });
  it('starts once with a DSN', () => {
    expect(initSentry('server', prod)).toBe(true);
    expect(initSentry('server', prod)).toBe(true);
    expect(mockInit).toHaveBeenCalledTimes(1);
  });
});

describe('options', () => {
  it('traces 10% in production and preview, none in development', () => {
    expect(tracesRate('production')).toBe(0.1);
    expect(tracesRate('preview')).toBe(0.1);
    expect(tracesRate('development')).toBe(0);
    expect(tracesRate(undefined)).toBe(0);
  });
  it.each(['client', 'server', 'edge'] as const)('%s: no default PII, scrubbers wired, release and environment set', (r) => {
    const o: any = buildSentryOptions(r, prod);
    expect(o.sendDefaultPii).toBe(false);
    expect(o.tracesSampleRate).toBe(0.1);
    expect(o.release).toBe('abc123');
    expect(o.environment).toBe('production');
    const ev = o.beforeSend({ request: { data: { a: 1 }, cookies: { a: 'b' }, url: '/x/12345678?e=a@b.rw' }, user: { email: 'a@b.rw', id: 'u1' } }, {});
    expect(ev.request.data).toBeUndefined();
    expect(ev.user).toEqual({ id: 'u1' });
    expect(o.beforeSendTransaction({ request: { url: '/x/12345678?e=1' } }).request.url).toBe('/x/:id');
    expect(o.beforeBreadcrumb({ data: { url: '/x/12345678?e=1' } }).data.url).toBe('/x/:id');
  });
  it('replay is masked-all, error-only and small; server and edge have no replay', () => {
    const o: any = buildSentryOptions('client', prod);
    expect(o.replaysSessionSampleRate).toBe(0);
    expect(o.replaysOnErrorSampleRate).toBe(0.1);
    expect(clientIntegrations()).toHaveLength(2);
    expect(Sentry.replayIntegration).toHaveBeenCalledWith({ maskAllText: true, maskAllInputs: true, blockAllMedia: true });
    expect(Sentry.captureConsoleIntegration).toHaveBeenCalledWith({ levels: ['error'] });
    expect((buildSentryOptions('server', { ...prod, integrations: [1] }) as any).integrations).toBeUndefined();
    expect(buildSentryOptions('client', { ...prod, integrations: [1] })?.integrations).toEqual([1]);
    expect((buildSentryOptions('edge', prod) as any).replaysOnErrorSampleRate).toBeUndefined();
  });
  it('browser reports carry the role tag and an opaque user id only', () => {
    const o: any = buildSentryOptions('client', { ...prod, identity: () => ({ role: 'SYSTEM_ADMIN', id: 'u-9' }) });
    const ev = o.beforeSend({ user: { email: 'x@y.rw' } }, { originalException: { response: { status: 500, headers: { 'x-request-id': 'req-1234abcd' } } } });
    expect(ev.tags).toMatchObject({ role: 'SYSTEM_ADMIN', requestId: 'req-1234abcd' });
    expect(ev.user).toEqual({ id: 'u-9' });
  });
});
