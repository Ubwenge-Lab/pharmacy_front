/**
 * Helpers for the super admin dashboard ("what needs me today"). Pure functions, so they can be tested without a page.
 */

/** How long an application should wait for a first decision, in days. A working target shown as a hint, not a rule enforced anywhere. */
export const REVIEW_TARGET_DAYS = 2;

export interface WaitingRow {
  id: string;
  name: string;
  createdAt?: string | null;
}

const DAY_MS = 86_400_000;

/** Whole days since `iso`, or null when the date is missing or not a date. Never negative. */
export function ageInDays(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return Math.max(0, Math.floor((now - t) / DAY_MS));
}

/** The longest wait among the rows, in days; null when no row has a usable date. */
export function oldestWaitDays(rows: Array<Pick<WaitingRow, 'createdAt'>>, now: number = Date.now()): number | null {
  const ages = rows.map((r) => ageInDays(r.createdAt, now)).filter((n): n is number => n !== null);
  return ages.length ? Math.max(...ages) : null;
}

export interface DecidedRow {
  id: string;
  name?: string;
  status?: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  approvedAt?: string | null;
  reviewedAt?: string | null;
}

export interface Decision {
  id: string;
  name: string;
  outcome: 'APPROVED' | 'REJECTED';
  at: string | null;
}

/** The newest approvals and rejections. The server sends no "reviewed at" for the list, so the best date it does send is used. */
export function recentDecisions(rows: DecidedRow[], limit = 5): Decision[] {
  return rows
    .filter((r) => r && (r.status === 'APPROVED' || r.status === 'REJECTED'))
    .map((r): Decision => ({
      id: r.id,
      name: r.name || '',
      outcome: r.status as 'APPROVED' | 'REJECTED',
      at: r.reviewedAt ?? r.approvedAt ?? r.updatedAt ?? r.createdAt ?? null,
    }))
    .sort((a, b) => (Date.parse(b.at ?? '') || 0) - (Date.parse(a.at ?? '') || 0))
    .slice(0, limit);
}
