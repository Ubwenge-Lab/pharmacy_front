import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from '@/lib/i18n/en';

export async function initI18n() {
  if (!i18n.isInitialized) {
    await i18n.use(initReactI18next).init({
      resources: { en: { translation: en } },
      lng: 'en',
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
    });
  }
}

export const apiErr = (status: number) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data: {} } });

export const healthOk = {
  api: { version: 'abcdef1234567890', appEnv: 'staging', uptimeSeconds: 93784 },
  database: { ok: true, latencyMs: 3.4 },
  redis: 'ok',
  migrations: { applied: 17, latest: '20261226100000_system_admin_job_runs' },
  jobs: [
    { jobName: 'audit-cleanup-job', lastRun: { startedAt: '2026-12-24T02:00:00.000Z', finishedAt: '2026-12-24T02:00:02.500Z', ok: true, errorMessage: null }, nextRunAt: '2026-12-25T02:00:00.000Z' },
    { jobName: 'inventory-expiry-check', lastRun: { startedAt: '2026-12-24T03:00:00.000Z', finishedAt: '2026-12-24T03:00:01.000Z', ok: false, errorMessage: 'x'.repeat(300) }, nextRunAt: null },
    { jobName: 'growth-table-cleanup', lastRun: null, nextRunAt: '2026-12-25T04:00:00.000Z' },
  ],
};
