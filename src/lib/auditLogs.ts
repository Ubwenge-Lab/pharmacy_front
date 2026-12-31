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
// back-end docs/SYSTEM-ADMIN.md). This is the only route the web uses; any error (a 404 included) reaches the page's
// normal error state.
export const AUDIT_ROUTE = '/system-admin/audit-logs';

export interface AuditPage {
  rows: AuditRow[];
  total: number;
  /** Opaque token for the next page (cursor from X-Next-Cursor); null when done. */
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

/** Re-applied to loaded rows (harmless when the server already filtered). */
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
  if (filters.entity) params.entity = filters.entity;
  if (filters.actor.trim()) params.actorId = filters.actor.trim();
  if (next) params.cursor = next;

  const res = await api.get(AUDIT_ROUTE, { params });
  const body = res.data;
  const list: unknown[] = Array.isArray(body) ? body : Array.isArray(body?.items) ? body.items : [];
  const rows = list.map(toAuditRow).filter((r): r is AuditRow => r !== null).filter((r) => matchesFilters(r, filters));
  const headers = (res.headers ?? {}) as Record<string, string | undefined>;
  const headerTotal = headers['x-total-count'] != null ? Number(headers['x-total-count']) : NaN;
  const total = Number.isFinite(headerTotal) ? headerTotal : Number(body?.total ?? rows.length);
  return { rows, total, next: headers['x-next-cursor'] || null };
}
