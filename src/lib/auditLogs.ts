import api from '@/lib/api';

/** One audit row as the platform-wide browser shows it. Payload and IP are deliberately not part of the view model. */
export interface AuditRow {
  id: string;
  createdAt: string | null;
  action: string;
  outcome: 'SUCCESS' | 'FAILURE' | null;
  actorEmail: string | null;
  actorRole: string | null;
  entityType: string | null;
  entityId: string | null;
}

export interface AuditFilters {
  action: string;
  actor: string;
  entity: string;
  from: string; // YYYY-MM-DD
  to: string; // YYYY-MM-DD
}

export const EMPTY_FILTERS: AuditFilters = { action: '', actor: '', entity: '', from: '', to: '' };
export const AUDIT_PAGE_SIZE = 50;
export const ENTITY_TYPES = ['User', 'Pharmacy', 'Branch', 'Hospital', 'Appointment', 'Order', 'Prescription', 'System'] as const;

// TODO(back-end): GET /system-admin/audit-logs (bounded, X-Total-Count / X-Next-Cursor) is being added. It is not in
// docs/openapi.json yet, so this reads the existing GET /audit/logs (SUPER_ADMIN and SYSTEM_ADMIN, offset paging,
// { items, total }). Switch AUDIT_ROUTE and keep the header branch below once the new route ships.
export const AUDIT_ROUTE = '/audit/logs';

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
    actorEmail: str(raw.actorEmail),
    actorRole: str(raw.actorRole),
    entityType: str(raw.targetType) ?? str(raw.entityType),
    entityId: str(raw.targetId) ?? str(raw.entityId),
  };
}

/** Day bounds as ISO instants for the back-end (start of `from`, end of `to`, Kigali calendar days). */
const dayStart = (d: string) => `${d}T00:00:00+02:00`;
const dayEnd = (d: string) => `${d}T23:59:59.999+02:00`;

export function matchesFilters(r: AuditRow, f: AuditFilters): boolean {
  if (f.actor && !`${r.actorEmail ?? ''} ${r.actorRole ?? ''}`.toLowerCase().includes(f.actor.trim().toLowerCase())) return false;
  if (f.action && !r.action.toLowerCase().includes(f.action.trim().toLowerCase())) return false;
  if (f.entity && (r.entityType ?? '').toLowerCase() !== f.entity.toLowerCase()) return false;
  if (r.createdAt) {
    const t = Date.parse(r.createdAt);
    if (f.from && t < Date.parse(dayStart(f.from))) return false;
    if (f.to && t > Date.parse(dayEnd(f.to))) return false;
  }
  return true;
}

export async function fetchAuditPage(filters: AuditFilters, next: string | null): Promise<AuditPage> {
  const params: Record<string, string | number> = { limit: AUDIT_PAGE_SIZE };
  if (filters.action.trim()) params.action = filters.action.trim();
  if (filters.entity) params.targetType = filters.entity;
  // Not supported by the old route (ignored there, re-applied below); sent for the bounded route.
  if (filters.actor.trim()) params.actor = filters.actor.trim();
  if (filters.from) params.from = dayStart(filters.from);
  if (filters.to) params.to = dayEnd(filters.to);
  const offset = next && /^\d+$/.test(next) ? Number(next) : 0;
  if (next && !/^\d+$/.test(next)) params.cursor = next;
  else params.offset = offset;

  const res = await api.get(AUDIT_ROUTE, { params });
  const body = res.data;
  const list: unknown[] = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : [];
  const rows = list.map(toAuditRow).filter((r): r is AuditRow => r !== null).filter((r) => matchesFilters(r, filters));
  const headers = (res.headers ?? {}) as Record<string, string | undefined>;
  const headerTotal = Number(headers['x-total-count']);
  const total = Number.isFinite(headerTotal) && headers['x-total-count'] != null ? headerTotal : Number(body?.total ?? rows.length);
  const cursor = headers['x-next-cursor'];
  let nextToken: string | null = null;
  if (cursor) nextToken = cursor;
  else if (!Array.isArray(body) && list.length >= AUDIT_PAGE_SIZE && offset + list.length < total) nextToken = String(offset + list.length);
  return { rows, total, next: nextToken };
}
