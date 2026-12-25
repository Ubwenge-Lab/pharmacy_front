import { normalizeHealth, normalizeSetup } from '@/lib/systemAdmin';
import { buildSetupItems, summarizeSetup } from '@/lib/setupItems';
import { platformStatus } from '@/lib/platformStatus';

const okHealth = normalizeHealth({ database: { ok: true, latencyMs: 2 }, redis: 'ok', jobs: [{ jobName: 'a', lastRun: { ok: true }, nextRunAt: null }] });
const fullSetup = normalizeSetup({
  database: true, redis: true, documentStorage: true, emailProvider: true, sentry: true, otlp: true,
  videoProvider: { name: 'jitsi-public', configured: true },
  jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true },
  flags: { aiPrescriptionReading: false },
});

describe('setup items', () => {
  it('counts ready items and groups them', () => {
    const items = buildSetupItems(fullSetup);
    expect(items.map((i) => i.group)).toEqual(['required', 'required', 'required', 'required', 'recommended', 'recommended', 'recommended', 'recommended', 'optional', 'optional']);
    expect(summarizeSetup(items)).toMatchObject({ ready: 10, total: 10, overall: 'ready' });
  });
  it('AI service only counts when AI reading is on', () => {
    const on = normalizeSetup({ ...fullSetup.checks, jwt: fullSetup.jwt, flags: { aiPrescriptionReading: true, geminiConfigured: false } });
    expect(buildSetupItems(on).some((i) => i.id === 'aiService' && i.state === 'missing')).toBe(true);
    expect(buildSetupItems(fullSetup).some((i) => i.id === 'aiService')).toBe(false);
  });
  it('a missing required item means attention; unknown required means unknown; optional gaps never raise it', () => {
    const bad = normalizeSetup({ database: false, jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true } });
    expect(summarizeSetup(buildSetupItems(bad)).overall).toBe('attention');
    expect(summarizeSetup(buildSetupItems(normalizeSetup({ database: true }))).overall).toBe('unknown');
    const optionalOnly = normalizeSetup({
      database: true, redis: false, otlp: false, documentStorage: true, emailProvider: true, sentry: true,
      videoProvider: { name: 'x', configured: true }, jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true },
    });
    expect(summarizeSetup(buildSetupItems(optionalOnly)).overall).toBe('ready');
  });
  it('JaaS needs its own setting names; names from the API must look like names', () => {
    const jaas = normalizeSetup({ videoProvider: { name: 'jaas', configured: false } });
    expect(buildSetupItems(jaas).find((i) => i.id === 'video')?.vars).toEqual(['VIDEO_PROVIDER', 'JAAS_APP_ID', 'JAAS_KEY_ID', 'JAAS_PRIVATE_KEY']);
    const withVars = normalizeSetup({ variables: { redis: ['REDIS_URL', 'hunter2 is my password', 5] } });
    expect(withVars.variables.redis).toEqual(['REDIS_URL']);
  });
});

describe('platform status', () => {
  it('unknown when nothing loaded', () => {
    expect(platformStatus({ health: null, setup: null, activeErrors: null })).toEqual({ level: 'unknown', issues: [] });
  });
  it('ok when everything is fine', () => {
    expect(platformStatus({ health: okHealth, setup: fullSetup, activeErrors: 0 }).level).toBe('ok');
  });
  it('active errors are "watch"; a dead database or a failed job is "attention"', () => {
    expect(platformStatus({ health: okHealth, setup: fullSetup, activeErrors: 3 })).toMatchObject({ level: 'watch', issues: [{ id: 'activeErrors', count: 3 }] });
    const down = normalizeHealth({ database: { ok: false }, jobs: [] });
    expect(platformStatus({ health: down, setup: null, activeErrors: 0 }).level).toBe('attention');
    const failed = normalizeHealth({ database: { ok: true }, jobs: [{ jobName: 'j', lastRun: { ok: false }, nextRunAt: null }] });
    expect(platformStatus({ health: failed, setup: null, activeErrors: 0 }).issues[0]).toMatchObject({ id: 'failedJobs', count: 1 });
  });
});
