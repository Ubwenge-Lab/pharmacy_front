import api from '@/lib/api';

/** One audit row as the platform-wide browser shows it. Payload, IP and e-mail are deliberately not part of the view model. */
export interface AuditRow {
  id: string;
  createdAt: string | null;
  action: string;
  outcome: 'SUCCESS' | 'FAILURE' | null;
  actorId: string | null;
  actorRole: string | null;
  entityType: string | null;
  entityId: string | null;
}

export interface AuditFilters {
  action: string;
  actor: string; // actor id
  entity: string;
  from: string; // YYYY-MM-DD (a Kigali day)
  to: string; // YYYY-MM-DD (a Kigali day)
}

export const EMPTY_FILTERS: AuditFilters = { action: '', actor: '', entity: '', from: '', to: '' };
export const AUDIT_PAGE_SIZE = 50;
export const ENTITY_TYPES = ['User', 'Pharmacy', 'Branch', 'Hospital', 'Appointment', 'Order', 'Prescription', 'System'] as const;

// GET /system-admin/audit-logs (SYSTEM_ADMIN, bounded: plain array + X-Total-Count / X-Next-Cursor, newest first;
// back-end docs/SYSTEM-ADMIN.md). The old GET /audit/logs is deprecated and kept for one release, so a 404 from the
// new route (an API build that does not have it yet) falls back to it for the rest of the session.
export const AUDIT_ROUTE = '/system-admin/audit-logs';
export const LEGACY_AUDIT_ROUTE = '/audit/logs';
let useLegacy = false;

export interface AuditPage {
  rows: AuditRow[];
  total: number;
  /** Opaque token for the next page (cursor from X-Next-Cursor, or the offset on the old route); null when done. */
  next: string | null;
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null);

export function toAuditRow(raw: any): AuditRow | null {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') return null;
  const outcome = raw.outcome === 'SUCCESS' || raw.outcome === 'FAILURE' ? raw.outcome : null;
  return {
    id: raw.id,
    createdAt: str(raw.createdAt),
    action: str(raw.action) ?? '-',
    outcome,
    actorId: str(raw.actorId),
    actorRole: str(raw.actorRole),
    entityType: str(raw.entity) ?? str(raw.targetType) ?? str(raw.entityType),
    entityId: str(raw.targetId) ?? str(raw.entityId),
  };
}

/** Re-applied to loaded rows (the old route ignores some filters; harmless on the new one). */
export function matchesFilters(r: AuditRow, f: AuditFilters): boolean {
  if (f.actor && !`${r.actorId ?? ''} ${r.actorRole ?? ''}`.toLowerCase().includes(f.actor.trim().toLowerCase())) return false;
  if (f.action && !r.action.toLowerCase().includes(f.action.trim().toLowerCase())) return false;
  if (f.entity && (r.entityType ?? '').toLowerCase() !== f.entity.toLowerCase()) return false;
  if (r.createdAt) {
    const t = Date.parse(r.createdAt);
    if (f.from && t < Date.parse(`${f.from}T00:00:00+02:00`)) return false;
    if (f.to && t > Date.parse(`${f.to}T23:59:59.999+02:00`)) return false;
  }
  return true;
}

export async function fetchAuditPage(filters: AuditFilters, next: string | null): Promise<AuditPage> {
  const params: Record<string, string | number> = { limit: AUDIT_PAGE_SIZE };
  if (filters.action.trim()) params.action = filters.action.trim();
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  const offset = next && /^\d+$/.test(next) ? Number(next) : 0;

  const call = async (legacy: boolean) => {
    const q = { ...params };
    if (legacy) {
      if (filters.entity) q.targetType = filters.entity;
      q.offset = offset;
    } else {
      if (filters.entity) q.entity = filters.entity;
      if (filters.actor.trim()) q.actorId = filters.actor.trim();
      if (next) q.cursor = next;
    }
    return api.get(legacy ? LEGACY_AUDIT_ROUTE : AUDIT_ROUTE, { params: q });
  };

  let res;
  if (useLegacy) res = await call(true);
  else {
    try {
      res = await call(false);
    } catch (e: any) {
      if (e?.response?.status !== 404) throw e;
      useLegacy = true;
      res = await call(true);
    }
  }
  const body = res.data;
  const list: unknown[] = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : [];
  const rows = list.map(toAuditRow).filter((r): r is AuditRow => r !== null).filter((r) => matchesFilters(r, filters));
  const headers = (res.headers ?? {}) as Record<string, string | undefined>;
  const headerTotal = headers['x-total-count'] != null ? Number(headers['x-total-count']) : NaN;
  const total = Number.isFinite(headerTotal) ? headerTotal : Number(body?.total ?? rows.length);
  const cursor = headers['x-next-cursor'];
  let nextToken: string | null = null;
  if (cursor) nextToken = cursor;
  else if (!Array.isArray(body) && list.length >= AUDIT_PAGE_SIZE && offset + list.length < total) nextToken = String(offset + list.length);
  return { rows, total, next: nextToken };
}

/** Test hook: forget that the new route was missing. */
export function resetAuditRoute() {
  useLegacy = false;
}
