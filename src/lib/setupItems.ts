import type { SetupCheck } from '@/lib/systemAdmin';

/**
 * The setup-check payload turned into a flat, grouped list the page can summarise ("7 of 10 ready").
 * Only yes/no facts and setting NAMES are handled here; the server never sends values and neither does this file.
 */
export type SetupGroup = 'required' | 'recommended' | 'optional';
export type SetupState = 'ready' | 'missing' | 'unknown';

export interface SetupItem {
  id: string;
  group: SetupGroup;
  state: SetupState;
  /** Names of the settings to add (for example DATABASE_URL). Empty when none apply. */
  vars: string[];
}

export const GROUP_ORDER: SetupGroup[] = ['required', 'recommended', 'optional'];

/** Setting names the back-end reads for each item. Used when the API does not send its own list. */
const DEFAULT_VARS: Record<string, string[]> = {
  database: ['DATABASE_URL'],
  jwtAccess: ['JWT_SECRET'],
  jwtRefresh: ['JWT_REFRESH_SECRET'],
  jwtDiffer: ['JWT_SECRET', 'JWT_REFRESH_SECRET'],
  documentStorage: ['R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'DOCUMENT_R2_BUCKET', 'R2_ACCOUNT_ID'],
  emailProvider: ['RESEND_API_KEY'],
  sentry: ['SENTRY_DSN'],
  redis: ['REDIS_URL'],
  otlp: ['OTEL_EXPORTER_OTLP_ENDPOINT'],
  video: ['VIDEO_PROVIDER'],
  videoJaas: ['VIDEO_PROVIDER', 'JAAS_APP_ID', 'JAAS_KEY_ID', 'JAAS_PRIVATE_KEY'],
  aiService: ['GEMINI_API_KEY'],
};

const st = (v: boolean | null): SetupState => (v === true ? 'ready' : v === false ? 'missing' : 'unknown');

export function buildSetupItems(d: SetupCheck): SetupItem[] {
  const vars = (id: string, fallback = id) => d.variables[id] ?? DEFAULT_VARS[fallback] ?? [];
  const items: SetupItem[] = [
    { id: 'database', group: 'required', state: st(d.checks.database), vars: vars('database') },
    { id: 'jwtAccess', group: 'required', state: st(d.jwt.accessSecretOk), vars: vars('jwtAccess') },
    { id: 'jwtRefresh', group: 'required', state: st(d.jwt.refreshSecretOk), vars: vars('jwtRefresh') },
    { id: 'jwtDiffer', group: 'required', state: st(d.jwt.secretsDiffer), vars: vars('jwtDiffer') },
    { id: 'documentStorage', group: 'recommended', state: st(d.checks.documentStorage), vars: vars('documentStorage') },
    { id: 'emailProvider', group: 'recommended', state: st(d.checks.emailProvider), vars: vars('emailProvider') },
    { id: 'sentry', group: 'recommended', state: st(d.checks.sentry), vars: vars('sentry') },
  ];
  if (d.video) {
    items.push({ id: 'video', group: 'recommended', state: st(d.video.configured), vars: vars('video', d.video.name === 'jaas' ? 'videoJaas' : 'video') });
  }
  if (d.flags.aiPrescriptionReading === true) {
    items.push({ id: 'aiService', group: 'recommended', state: st(d.flags.geminiConfigured), vars: vars('aiService') });
  }
  items.push(
    { id: 'redis', group: 'optional', state: st(d.checks.redis), vars: vars('redis') },
    { id: 'otlp', group: 'optional', state: st(d.checks.otlp), vars: vars('otlp') },
  );
  return items;
}

export type SetupOverall = 'ready' | 'partial' | 'attention' | 'unknown';

export interface SetupSummary {
  ready: number;
  total: number;
  requiredMissing: number;
  recommendedMissing: number;
  overall: SetupOverall;
}

/** "ready" = everything required and recommended is in place; "partial" = the platform works but a recommended step is open. */
export function summarizeSetup(items: SetupItem[]): SetupSummary {
  const count = (g: SetupGroup, s: SetupState) => items.filter((i) => i.group === g && i.state === s).length;
  const requiredMissing = count('required', 'missing');
  const requiredUnknown = count('required', 'unknown');
  const recommendedMissing = count('recommended', 'missing');
  const overall: SetupOverall = requiredMissing > 0 ? 'attention' : requiredUnknown > 0 ? 'unknown' : recommendedMissing > 0 ? 'partial' : 'ready';
  return { ready: items.filter((i) => i.state === 'ready').length, total: items.length, requiredMissing, recommendedMissing, overall };
}
