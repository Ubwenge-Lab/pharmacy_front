// Types, tolerant normalisers and helpers for the system-admin maintenance API.
// Older servers may omit fields or whole sections; every normaliser fills safe defaults
// so the pages never crash on a partial payload.

export type RedisState = 'ok' | 'unreachable' | 'not configured' | 'unknown';

export interface JobRun {
  startedAt: string | null;
  finishedAt: string | null;
  ok: boolean | null;
  errorMessage: string | null;
}
export interface JobRow {
  jobName: string;
  lastRun: JobRun | null;
  nextRunAt: string | null;
}
export interface Health {
  api: { version: string | null; appEnv: string | null; uptimeSeconds: number | null };
  database: { ok: boolean | null; latencyMs: number | null };
  redis: RedisState;
  migrations: { applied: number | null; latest: string | null };
  jobs: JobRow[];
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const bool = (v: unknown): boolean | null => (typeof v === 'boolean' ? v : null);

export function normalizeHealth(raw: unknown): Health {
  const r = obj(raw);
  const a = obj(r.api);
  const d = obj(r.database);
  const m = obj(r.migrations);
  const redis: RedisState = r.redis === 'ok' || r.redis === 'unreachable' || r.redis === 'not configured' ? r.redis : 'unknown';
  const jobs = Array.isArray(r.jobs)
    ? r.jobs
        .map((j): JobRow | null => {
          const o = obj(j);
          const name = str(o.jobName);
          if (!name) return null;
          const lr = o.lastRun && typeof o.lastRun === 'object' ? obj(o.lastRun) : null;
          return {
            jobName: name,
            lastRun: lr
              ? { startedAt: str(lr.startedAt), finishedAt: str(lr.finishedAt), ok: bool(lr.ok), errorMessage: str(lr.errorMessage) }
              : null,
            nextRunAt: str(o.nextRunAt),
          };
        })
        .filter((j): j is JobRow => j !== null)
    : [];
  return {
    api: { version: str(a.version), appEnv: str(a.appEnv), uptimeSeconds: num(a.uptimeSeconds) },
    database: { ok: bool(d.ok), latencyMs: num(d.latencyMs) },
    redis,
    migrations: { applied: num(m.applied), latest: str(m.latest) },
    jobs,
  };
}

export interface SetupCheck {
  checks: Record<'database' | 'redis' | 'documentStorage' | 'emailProvider' | 'sentry' | 'otlp', boolean | null>;
  /** Video provider the server asked for and whether it is fully configured; null when the server does not report it. */
  video: { name: string; configured: boolean | null } | null;
  /** Setting NAMES (never values) the server says each item needs, when it says so. */
  variables: Record<string, string[]>;
  jwt: { accessSecretOk: boolean | null; refreshSecretOk: boolean | null; secretsDiffer: boolean | null };
  flags: { appEnv: string | null; enforceVerificationDocs: boolean | null; aiPrescriptionReading: boolean | null; geminiConfigured: boolean | null };
}
/** A setting name such as DATABASE_URL. Anything else (a value, a sentence) is dropped. */
export const ENV_NAME_RE = /^[A-Z][A-Z0-9_]{1,63}$/;
export const SETUP_KEYS = ['database', 'redis', 'documentStorage', 'emailProvider', 'sentry', 'otlp'] as const;

export function normalizeSetup(raw: unknown): SetupCheck {
  const r = obj(raw);
  const j = obj(r.jwt);
  const f = obj(r.flags);
  const checks = {} as SetupCheck['checks'];
  SETUP_KEYS.forEach((k) => (checks[k] = bool(r[k])));
  const v = obj(r.videoProvider);
  const vName = str(v.name);
  const variables: Record<string, string[]> = {};
  Object.entries(obj(r.variables)).forEach(([k, list]) => {
    if (!Array.isArray(list)) return;
    const names = list.filter((n): n is string => typeof n === 'string' && ENV_NAME_RE.test(n));
    if (names.length) variables[k] = names;
  });
  return {
    checks,
    video: vName ? { name: vName, configured: bool(v.configured) } : null,
    variables,
    jwt: { accessSecretOk: bool(j.accessSecretOk), refreshSecretOk: bool(j.refreshSecretOk), secretsDiffer: bool(j.secretsDiffer) },
    flags: {
      appEnv: str(f.appEnv),
      enforceVerificationDocs: bool(f.enforceVerificationDocs),
      aiPrescriptionReading: bool(f.aiPrescriptionReading),
      geminiConfigured: bool(f.geminiConfigured),
    },
  };
}

export type CountMap = Record<string, number>;
export interface Usage {
  generatedAt: string | null;
  usersByRole: CountMap;
  pharmaciesByStatus: CountMap;
  hospitalsByStatus: CountMap;
  branchesByStatus: CountMap;
  orders: { last7Days: number | null; last30Days: number | null };
  appointments: { last7Days: number | null; last30Days: number | null };
  verificationDocumentsPendingReview: number | null;
}
const countMap = (v: unknown): CountMap => {
  const out: CountMap = {};
  Object.entries(obj(v)).forEach(([k, n]) => {
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) out[k] = n;
  });
  return out;
};
export function normalizeUsage(raw: unknown): Usage {
  const r = obj(raw);
  const win = (v: unknown) => ({ last7Days: num(obj(v).last7Days), last30Days: num(obj(v).last30Days) });
  return {
    generatedAt: str(r.generatedAt),
    usersByRole: countMap(r.usersByRole),
    pharmaciesByStatus: countMap(r.pharmaciesByStatus),
    hospitalsByStatus: countMap(r.hospitalsByStatus),
    branchesByStatus: countMap(r.branchesByStatus),
    orders: win(r.orders),
    appointments: win(r.appointments),
    verificationDocumentsPendingReview: num(r.verificationDocumentsPendingReview),
  };
}

export interface LookupAudit {
  id: string;
  createdAt: string | null;
  action: string | null;
  outcome: string | null;
  actorRole: string | null;
  targetType: string | null;
  targetId: string | null;
}
export interface Lookup {
  requestId: string;
  sentryUrl: string | null;
  /** Deep links the API may add when Grafana is configured. External https links only. */
  grafanaLogsUrl: string | null;
  grafanaTraceUrl: string | null;
  auditLogs: LookupAudit[];
}
const httpsOnly = (v: unknown): string | null => {
  const u = str(v);
  return u && /^https:\/\//i.test(u) ? u : null;
};
export function normalizeLookup(raw: unknown, fallbackId: string): Lookup {
  const r = obj(raw);
  return {
    requestId: str(r.requestId) ?? fallbackId,
    // only ever link to an https URL
    sentryUrl: httpsOnly(r.sentryUrl),
    grafanaLogsUrl: httpsOnly(r.grafanaLogsUrl),
    grafanaTraceUrl: httpsOnly(r.grafanaTraceUrl),
    auditLogs: Array.isArray(r.auditLogs)
      ? r.auditLogs.map((a, i) => {
          const o = obj(a);
          return {
            id: str(o.id) ?? String(i),
            createdAt: str(o.createdAt),
            action: str(o.action),
            outcome: str(o.outcome),
            actorRole: str(o.actorRole),
            targetType: str(o.targetType),
            targetId: str(o.targetId),
          };
        })
      : [],
  };
}

export const REQUEST_ID_RE = /^[A-Za-z0-9._-]{8,128}$/;
export const REQUEST_ID_EXAMPLE = '3f2a9c1e-7b4d-4e0a-9f61-2c8d5a7b1e34';

export function formatUptime(seconds: number | null): string {
  if (seconds === null) return '—';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${Math.floor(seconds)}s`;
}

export function durationMs(run: JobRun | null): number | null {
  if (!run?.startedAt || !run.finishedAt) return null;
  const ms = Date.parse(run.finishedAt) - Date.parse(run.startedAt);
  return Number.isFinite(ms) && ms >= 0 ? ms : null;
}
export function formatDuration(ms: number | null): string {
  if (ms === null) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
}
export function truncate(text: string, max = 120): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}
export function formatDateTime(iso: string | null, locale?: string): string {
  if (!iso) return '—';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '—';
  return new Date(t).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
}

export type JobState = 'never' | 'running' | 'ok' | 'failed';
export function jobState(j: JobRow): JobState {
  if (!j.lastRun) return 'never';
  if (j.lastRun.ok === true) return 'ok';
  if (j.lastRun.ok === false) return 'failed';
  return 'running';
}

export function httpStatusOf(error: unknown): number | null {
  const s = (error as { response?: { status?: unknown } })?.response?.status;
  return typeof s === 'number' ? s : null;
}

export interface SysUser {
  id: string;
  email: string;
  role: string;
  isActive: boolean;
  isVerified: boolean;
  createdAt: string | null;
  firstName: string;
  lastName: string;
}

/**
 * GET /system-admin/users is documented as a plain array, but an empty, wrapped
 * ({ items } / { data } / { users }) or partly filled payload must never crash the page:
 * anything that is not an object with an id is dropped and every field falls back to a safe value.
 */
export function normalizeUsers(raw: unknown): SysUser[] {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  const list = Array.isArray(raw) ? raw : r ? (['items', 'data', 'users'].map((k) => r[k]).find(Array.isArray) as unknown[] | undefined) ?? [] : [];
  const out: SysUser[] = [];
  list.forEach((entry, i) => {
    if (!entry || typeof entry !== 'object') return;
    const o = entry as Record<string, unknown>;
    const id = str(o.id) ?? (str(o.email) ? `email:${str(o.email)}` : null);
    if (!id) return;
    out.push({
      id: id || String(i),
      email: str(o.email) ?? '',
      role: str(o.role) ?? '',
      isActive: o.isActive !== false,
      isVerified: o.isVerified === true,
      createdAt: str(o.createdAt),
      firstName: str(o.firstName) ?? '',
      lastName: str(o.lastName) ?? '',
    });
  });
  return out;
}
