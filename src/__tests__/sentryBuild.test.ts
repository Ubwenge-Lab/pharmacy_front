import { planSentryBuild } from '@/lib/sentryBuild';

describe('planSentryBuild', () => {
  it('is OFF without a token', () => {
    const p = planSentryBuild({});
    expect(p.enabled).toBe(false);
    expect(p.lines[0]).toBe('[sentry] source maps: OFF (SENTRY_AUTH_TOKEN not set at build time)');
    expect(p.project).toBe('evuze-web');
  });

  it('is ON with org, project and a 7-char release, and never prints the token', () => {
    const p = planSentryBuild({ SENTRY_AUTH_TOKEN: 'fake-secret-value', VERCEL_GIT_COMMIT_SHA: 'abcdef1234567890' });
    expect(p.lines[0]).toBe('[sentry] source maps: ON -> org=ubwenge-lab project=evuze-web release=abcdef1');
    expect(p.lines.join('\n') + p.warnings.join('\n')).not.toContain('fake-secret-value');
  });

  it('ignores a foreign SENTRY_PROJECT and warns', () => {
    const p = planSentryBuild({ SENTRY_AUTH_TOKEN: 't', SENTRY_PROJECT: 'evuze-api' });
    expect(p.project).toBe('evuze-web');
    expect(p.warnings[0]).toContain('ignoring it');
    expect(p.lines[1]).toContain('SENTRY_PROJECT=evuze-api');
  });

  it('honours SENTRY_PROJECT_FORCE=true', () => {
    const p = planSentryBuild({ SENTRY_AUTH_TOKEN: 't', SENTRY_PROJECT: 'other', SENTRY_PROJECT_FORCE: 'true' });
    expect(p.project).toBe('other');
    expect(p.warnings[0]).toContain('SENTRY_PROJECT_FORCE=true');
  });

  it('honours SENTRY_ORG and reports release none', () => {
    const p = planSentryBuild({ SENTRY_AUTH_TOKEN: 't', SENTRY_ORG: 'acme' });
    expect(p.lines[0]).toBe('[sentry] source maps: ON -> org=acme project=evuze-web release=none');
  });
});
