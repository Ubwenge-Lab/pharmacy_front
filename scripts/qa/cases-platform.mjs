// System admin "Platform health" phone view: good, needs attention, down, plus the lookup box with links.
const SY = { id: 'u-sy', email: 'u-sy@example.org', role: 'SYSTEM_ADMIN', isVerified: true, profile: { firstName: 'Demo', lastName: 'Admin' } };
const NOW = Date.UTC(2026, 11, 28, 7, 0);
const ago = (h) => new Date(NOW - h * 3600e3).toISOString();
const health = {
  api: { version: '1.4.0', appEnv: 'production', uptimeSeconds: 183000 }, database: { ok: true, latencyMs: 12 }, redis: 'not configured', migrations: { applied: 41, latest: 'x' },
  jobs: [{ jobName: 'appointment-reminders', lastRun: { startedAt: ago(1), finishedAt: ago(1), ok: true, errorMessage: null }, nextRunAt: null }],
};
const setupGood = {
  database: true, redis: false, documentStorage: true, emailProvider: true, sentry: true, otlp: false,
  videoProvider: { name: 'jitsi-public', configured: true },
  jwt: { accessSecretOk: true, refreshSecretOk: true, secretsDiffer: true },
  flags: { appEnv: 'production', aiPrescriptionReading: false, geminiConfigured: false },
};
const setupBad = { ...setupGood, emailProvider: false, documentStorage: false, sentry: false };
const rows = [
  { id: 'a1', createdAt: ago(1), action: 'LOGIN_FAILURE', outcome: 'FAILURE', actorRole: 'PATIENT' },
  { id: 'a2', createdAt: ago(2), action: 'ORDER_CREATE', outcome: 'SUCCESS', actorRole: 'PATIENT' },
  { id: 'a3', createdAt: ago(5), action: 'HTTP_500', outcome: 'FAILURE', actorRole: 'CASHIER' },
];
const audit = { __body: rows, __headers: { 'X-Total-Count': '3' } };
const lookup = { requestId: 'req-1234abcd', sentryUrl: 'https://sentry.io/organizations/ubwenge-lab/issues/?query=requestId%3Areq-1234abcd', grafanaLogsUrl: 'https://example.grafana.net/explore?logs=1', grafanaTraceUrl: null, auditLogs: [{ id: '1', action: 'HTTP_500', outcome: 'FAILURE' }] };
const base = [[/notifications/, []], [/system-admin\/stats/, { systemUptime: 1, activeErrors: 0, auditLogsToday: 3 }], [/system-admin\/audit-logs/, audit], [/system-admin\/errors\/lookup/, lookup]];
const typeId = async (page) => {
  await page.fill('#platform-request-id', 'req-1234abcd');
  await page.click('button:has-text("Look up"), button:has-text("Rechercher"), button:has-text("Shakisha")');
  await page.waitForSelector('[data-testid=lookup-result]');
};
export const CASES = [
  { name: 'platform_good', role: 'SYSTEM_ADMIN', user: SY, path: '/system-admin/platform', api: [[/system-admin\/health/, health], [/system-admin\/setup-check/, setupGood], ...base] },
  { name: 'platform_attention', role: 'SYSTEM_ADMIN', user: SY, path: '/system-admin/platform', api: [[/system-admin\/health/, health], [/system-admin\/setup-check/, setupBad], ...base] },
  { name: 'platform_down', role: 'SYSTEM_ADMIN', user: SY, path: '/system-admin/platform', api: [[/system-admin\/health/, { __status: 500, __body: {} }], [/system-admin\/setup-check/, { __status: 500, __body: {} }], [/system-admin\/audit-logs/, { __status: 500, __body: {} }], [/notifications/, []]] },
  { name: 'platform_lookup', role: 'SYSTEM_ADMIN', user: SY, path: '/system-admin/platform', api: [[/system-admin\/health/, health], [/system-admin\/setup-check/, setupGood], ...base], prepare: typeId },
];
