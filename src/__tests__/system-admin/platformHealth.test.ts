import { externalLink, phoneLevel, recentFailures, reminderJob } from '@/lib/platformHealth';
import { normalizeHealth, normalizeLookup, normalizeSetup } from '@/lib/systemAdmin';
import { healthOk } from './kit';

const setupAll = normalizeSetup({
  database: true, redis: false, documentStorage: true, emailProvider: true, sentry: true, otlp: false,
  videoProvider: { name: 'jitsi-public', configured: true },
  jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true },
  flags: { aiPrescriptionReading: false },
});
const healthGood = normalizeHealth({ ...healthOk, jobs: [{ jobName: 'appointment-reminders', lastRun: { startedAt: 'a', finishedAt: 'b', ok: true } }] });

describe('phoneLevel', () => {
  it('All good when required and recommended are ready and no job failed (optional items do not count)', () => {
    expect(phoneLevel({ health: healthGood, setup: setupAll, healthFailed: false })).toBe('good');
  });
  it('Down when the server fails or the database is unreachable', () => {
    expect(phoneLevel({ health: null, setup: null, healthFailed: true })).toBe('down');
    expect(phoneLevel({ health: { ...healthGood, database: { ok: false, latencyMs: null } }, setup: setupAll, healthFailed: false })).toBe('down');
  });
  it('Needs attention for a missing recommended step, a failed job, or an unreadable setup check', () => {
    expect(phoneLevel({ health: healthGood, setup: { ...setupAll, checks: { ...setupAll.checks, emailProvider: false } }, healthFailed: false })).toBe('attention');
    expect(phoneLevel({ health: normalizeHealth(healthOk), setup: setupAll, healthFailed: false })).toBe('attention'); // healthOk has a failed job
    expect(phoneLevel({ health: healthGood, setup: null, healthFailed: false })).toBe('attention');
  });
  it('offline phone and nothing loaded are not reported as Down', () => {
    expect(phoneLevel({ health: null, setup: null, healthFailed: false, offline: true })).toBe('offline');
    expect(phoneLevel({ health: null, setup: null, healthFailed: false })).toBe('unknown');
  });
});

describe('recentFailures', () => {
  const now = Date.parse('2026-12-28T07:00:00Z');
  const row = (h: number, outcome: string) => ({ outcome, createdAt: new Date(now - h * 3600e3).toISOString() });
  it('counts only failures in the last 24 hours', () => {
    expect(recentFailures([row(1, 'FAILURE'), row(2, 'SUCCESS'), row(30, 'FAILURE')], now, 50)).toEqual({ count: 1, atLeast: false });
  });
  it('says "at least" when a full page is all inside the window', () => {
    const rows = Array.from({ length: 50 }, (_, i) => row(i / 10, i % 2 ? 'FAILURE' : 'SUCCESS'));
    expect(recentFailures(rows, now, 50)).toEqual({ count: 25, atLeast: true });
  });
});

describe('helpers', () => {
  it('finds the reminder job by name', () => {
    expect(reminderJob(healthGood.jobs)?.jobName).toBe('appointment-reminders');
    expect(reminderJob(normalizeHealth(healthOk).jobs)).toBeNull();
  });
  it('externalLink accepts https only', () => {
    expect(externalLink('https://sentry.io/organizations/x/')).toBe('https://sentry.io/organizations/x/');
    expect(externalLink('http://sentry.io')).toBeNull();
    expect(externalLink('javascript:alert(1)')).toBeNull();
    expect(externalLink('')).toBeNull();
    expect(externalLink(undefined)).toBeNull();
  });
  it('lookup keeps Grafana links only when https', () => {
    const l = normalizeLookup({ sentryUrl: 'https://s.io/x', grafanaLogsUrl: 'https://g.io/l', grafanaTraceUrl: 'http://g.io/t' }, 'req-12345678');
    expect(l.grafanaLogsUrl).toBe('https://g.io/l');
    expect(l.grafanaTraceUrl).toBeNull();
  });
});
