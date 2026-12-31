// The phone view of platform health: one status line from the server and the setup check, plus small helpers.
// Everything here is derived from endpoints that already exist; nothing is sent anywhere.
import type { Health, JobRow, SetupCheck } from '@/lib/systemAdmin';
import { platformStatus } from '@/lib/platformStatus';

export type PhoneLevel = 'good' | 'attention' | 'down' | 'offline' | 'unknown';

export interface LevelInput {
  health: Health | null;
  setup: SetupCheck | null;
  /** The last health call failed (network error or a 5xx answer). */
  healthFailed: boolean;
  /** This phone has no connection (so the platform itself says nothing). */
  offline?: boolean;
}

/**
 * Down = the server did not answer or says its database is unreachable.
 * Needs attention = it answers but a required or recommended step is open, a job failed, or the setup check could not be read.
 * All good = everything required and recommended is in place and no job failed. Optional items (cache, log shipping) never count.
 */
export function phoneLevel({ health, setup, healthFailed, offline }: LevelInput): PhoneLevel {
  if (offline) return 'offline';
  if (healthFailed) return 'down';
  if (health?.database.ok === false) return 'down';
  if (!health && !setup) return 'unknown';
  if (!health || !setup) return 'attention';
  return platformStatus({ health, setup, activeErrors: null }).level === 'ok' ? 'good' : 'attention';
}

export interface FailureCount {
  count: number;
  /** True when the newest records are all inside the window, so older failures may also exist. */
  atLeast: boolean;
}

/** Failed audit rows in the last 24 hours among the rows loaded. Rows carry no names here: only outcome and time are read. */
export function recentFailures(rows: { outcome: string | null; createdAt: string | null }[], now: number, pageSize: number, windowMs = 24 * 3600e3): FailureCount {
  const since = now - windowMs;
  const inWindow = rows.filter((r) => r.createdAt && Date.parse(r.createdAt) >= since);
  const count = inWindow.filter((r) => r.outcome === 'FAILURE').length;
  return { count, atLeast: rows.length >= pageSize && inWindow.length === rows.length };
}

/** The reminder job, matched by name, from the jobs list the health endpoint returns. */
export function reminderJob(jobs: JobRow[]): JobRow | null {
  return jobs.find((j) => /remind/i.test(j.jobName)) ?? null;
}

/** A configured quick link: https only, anything else (unset, http, junk) is treated as not configured. */
export function externalLink(value: string | undefined): string | null {
  const v = value?.trim();
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}
