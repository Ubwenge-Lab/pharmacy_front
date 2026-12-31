/**
 * Pending facility applications for the super admin: branches (GET /super-admin/branches/pending)
 * and hospitals (GET /super-admin/hospitals/pending). Rows are normalised to one shape so the
 * same list renders both. `documentCompleteness` is passed through untouched; it is read by
 * readCompleteness() and may be absent on older API builds.
 */
import type { SubjectType } from '@/lib/verification';

export interface PendingApplication {
  id: string;
  name: string;
  /** Second line under the name: contact email, or the manager's. */
  contact: string;
  /** Pharmacy for a branch, address for a hospital. */
  parent: string;
  parentLabel: 'Pharmacy' | 'Address';
  status: string;
  createdAt?: string;
  documentCompleteness?: unknown;
}

type Raw = Record<string, any>;

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** A list endpoint may answer with a bare array or `{ data: [...] }`. */
export function readRows(payload: unknown): Raw[] {
  const raw = Array.isArray(payload) ? payload : (payload as { data?: unknown } | null)?.data;
  return Array.isArray(raw) ? (raw.filter((r) => r && typeof r === 'object' && r.id) as Raw[]) : [];
}

export function normalizeBranch(r: Raw): PendingApplication {
  return {
    id: String(r.id),
    name: str(r.name) || 'Unnamed branch',
    contact: str(r.manager?.email) || str(r.branchManagerEmail) || str(r.phone),
    parent: str(r.pharmacy?.name),
    parentLabel: 'Pharmacy',
    status: str(r.branchStatus) || str(r.status) || 'PENDING',
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : undefined,
    documentCompleteness: r.documentCompleteness,
  };
}

export function normalizeHospital(r: Raw): PendingApplication {
  return {
    id: String(r.id),
    name: str(r.name) || 'Unnamed hospital',
    contact: str(r.user?.email) || str(r.email) || str(r.adminEmail) || str(r.phone),
    parent: str(r.address) || [str(r.district), str(r.province)].filter(Boolean).join(', '),
    parentLabel: 'Address',
    status: str(r.status) || 'PENDING',
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : undefined,
    documentCompleteness: r.documentCompleteness,
  };
}

export const PENDING_KINDS: Record<
  Extract<SubjectType, 'BRANCH' | 'HOSPITAL'>,
  { endpoint: string; normalize: (r: Raw) => PendingApplication }
> = {
  BRANCH: { endpoint: '/super-admin/branches/pending', normalize: normalizeBranch },
  HOSPITAL: { endpoint: '/super-admin/hospitals/pending', normalize: normalizeHospital },
};

export function statusLabel(status: string): string {
  switch (status) {
    case 'INVITED': return 'Invited';
    case 'PENDING': return 'Pending review';
    default: return status;
  }
}
