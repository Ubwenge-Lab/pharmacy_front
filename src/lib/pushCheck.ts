/** Normalising and judging the answer of POST /system-admin/push/test. The answer never holds a token or a credential. */

export const EXPECTED_FIREBASE_PROJECT = 'e-vuze-5521a';
export type PushTone = 'ok' | 'warn' | 'bad' | 'neutral';
export type FirebaseInit = 'ok' | 'failed' | 'skipped';

export interface PushDiagnosis {
  configured: boolean;
  misconfigured: boolean;
  firebaseInit: FirebaseInit;
  firebaseProjectId: string | null;
  devices: { active: number; revoked: number; platforms: string[]; lastRegisteredAt: string | null; lastSeen: string | null };
  prefs: { pushEnabled: boolean; appointmentReminders: boolean; medicationReminders: boolean; quietHoursActiveNow: boolean };
  send: { attempted: boolean; skippedBecause: string | null; sent: number; failed: number; errorCodes: string[] };
  hint: string;
}

export interface PushSetup {
  configured: boolean | null;
  misconfigured: boolean | null;
  firebaseInit: FirebaseInit | null;
  projectId: string | null;
}

type Rec = Record<string, unknown>;
const obj = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {});
const bool = (v: unknown) => v === true;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 300) : null);
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').map((x) => x.slice(0, 80)).slice(0, 20) : []);
const init = (v: unknown): FirebaseInit => (v === 'ok' || v === 'failed' ? v : 'skipped');

export function normalizePushDiagnosis(raw: unknown): PushDiagnosis {
  const r = obj(raw);
  const d = obj(r.devices);
  const p = obj(r.prefs);
  const s = obj(r.send);
  return {
    configured: bool(r.configured),
    misconfigured: bool(r.misconfigured),
    firebaseInit: init(r.firebaseInit),
    firebaseProjectId: str(r.firebaseProjectId),
    devices: { active: num(d.active), revoked: num(d.revoked), platforms: strs(d.platforms), lastRegisteredAt: str(d.lastRegisteredAt), lastSeen: str(d.lastSeen) },
    prefs: { pushEnabled: bool(p.pushEnabled), appointmentReminders: bool(p.appointmentReminders), medicationReminders: bool(p.medicationReminders), quietHoursActiveNow: bool(p.quietHoursActiveNow) },
    send: { attempted: bool(s.attempted), skippedBecause: str(s.skippedBecause), sent: num(s.sent), failed: num(s.failed), errorCodes: strs(s.errorCodes) },
    hint: str(r.hint) ?? '',
  };
}

/** The push section of GET /system-admin/setup-check. */
export function normalizePushSetup(raw: unknown): PushSetup {
  const p = obj(obj(raw).push);
  const has = (k: string) => typeof p[k] === 'boolean';
  return {
    configured: has('configured') ? bool(p.configured) : null,
    misconfigured: has('misconfigured') ? bool(p.misconfigured) : null,
    firebaseInit: p.firebaseInit === 'ok' || p.firebaseInit === 'failed' || p.firebaseInit === 'skipped' ? p.firebaseInit : null,
    projectId: str(p.projectId),
  };
}

export type PushRowId = 'key' | 'started' | 'project' | 'phones' | 'prefs' | 'quiet' | 'send';
export interface PushRow {
  id: PushRowId;
  tone: PushTone;
  /** which wording to use, resolved to text in the view */
  state: string;
}

/** One row per question, in reading order. `sendRequested` tells "check only" apart from "tried and skipped". */
export function buildPushRows(d: PushDiagnosis, sendRequested: boolean): PushRow[] {
  const key: PushRow = !d.configured ? { id: 'key', tone: 'bad', state: 'unset' } : d.misconfigured ? { id: 'key', tone: 'bad', state: 'invalid' } : { id: 'key', tone: 'ok', state: 'valid' };
  const started: PushRow = d.firebaseInit === 'ok' ? { id: 'started', tone: 'ok', state: 'ok' } : d.firebaseInit === 'failed' ? { id: 'started', tone: 'bad', state: 'failed' } : { id: 'started', tone: 'neutral', state: 'skipped' };
  const project: PushRow = !d.firebaseProjectId
    ? { id: 'project', tone: 'neutral', state: 'unknown' }
    : d.firebaseProjectId === EXPECTED_FIREBASE_PROJECT ? { id: 'project', tone: 'ok', state: 'match' } : { id: 'project', tone: 'warn', state: 'differs' };
  const phones: PushRow = d.devices.active > 0 ? { id: 'phones', tone: 'ok', state: 'some' } : { id: 'phones', tone: 'warn', state: 'none' };
  const pr = d.prefs;
  const prefs: PushRow = !pr.pushEnabled ? { id: 'prefs', tone: 'warn', state: 'off' } : !pr.appointmentReminders && !pr.medicationReminders ? { id: 'prefs', tone: 'warn', state: 'noReminders' } : { id: 'prefs', tone: 'ok', state: 'on' };
  const quiet: PushRow = pr.quietHoursActiveNow ? { id: 'quiet', tone: 'warn', state: 'active' } : { id: 'quiet', tone: 'ok', state: 'inactive' };
  const s = d.send;
  let send: PushRow;
  if (s.attempted) send = s.failed > 0 || s.sent === 0 ? { id: 'send', tone: 'bad', state: 'failed' } : { id: 'send', tone: 'ok', state: 'sent' };
  else if (sendRequested) send = { id: 'send', tone: 'warn', state: `skipped:${s.skippedBecause ?? 'unknown'}` };
  else send = { id: 'send', tone: 'neutral', state: 'checkOnly' };
  return [key, started, project, phones, prefs, quiet, send];
}

/** What the page shows for a failed call. */
export type PushCallError = 'rateLimit' | 'forbidden' | 'network' | 'other';
export function pushErrorKind(e: unknown): PushCallError | 'unauthorized' {
  const res = (e as { response?: { status?: number } })?.response;
  if (!res) return 'network';
  if (res.status === 401) return 'unauthorized';
  if (res.status === 403) return 'forbidden';
  if (res.status === 429) return 'rateLimit';
  return 'other';
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
