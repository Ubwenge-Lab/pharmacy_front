import { uiLang } from '@/lib/tr';
import { formatKigaliDate } from '@/lib/time';
import { formatCurrency } from '@/lib/currency';
/**
 * Shared, defensive helpers for notification `type`. The server can add a type at
 * any time (PRESCRIPTION_REQUEST_RECEIVED is the latest), so every screen must
 * treat a missing or unknown type as "show the title/message the server sent with
 * a generic bell" rather than crash or print "undefined".
 */

export const NOTIFICATION_TYPES = {
  PRESCRIPTION_REQUEST_RECEIVED: 'PRESCRIPTION_REQUEST_RECEIVED',
  PRESCRIPTION_READY: 'PRESCRIPTION_READY',
} as const;

/** Upper-cased type, '' when the server sent none. */
export const normType = (type: unknown): string => (typeof type === 'string' ? type.toUpperCase() : '');

/** Visible text: the server's own value, a fallback only if it is empty. */
export const textOr = (value: unknown, fallback = ''): string =>
  typeof value === 'string' && value.trim() !== '' ? value : fallback;

/** A readable label for a type with no title, e.g. NEW_THING -> "New thing". */
export const humanizeType = (type: unknown): string => {
  const s = normType(type).replace(/_/g, ' ').trim().toLowerCase();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Notification';
};

/**
 * Where a notification opens for pharmacy/branch staff. Order links win when an
 * orderId is present; otherwise the type decides. null = not clickable.
 */
export const staffNotificationHref = (
  n: { type?: unknown; orderId?: string | null },
  orderHref: (orderId: string) => string,
): string | null => {
  if (normType(n.type) === NOTIFICATION_TYPES.PRESCRIPTION_REQUEST_RECEIVED) return '/branch/prescriptions';
  if (n.orderId) return orderHref(n.orderId);
  return null;
};

/**
 * Where a patient notification opens. PRESCRIPTION_READY goes to the prescription
 * (its id is not a UUID, e.g. EVUZE-PRESC-2026-123456), or the list when the id is
 * missing; order notifications go to the order. null = not clickable.
 */
export const patientNotificationHref = (n: {
  type?: unknown;
  orderId?: string | null;
  prescriptionId?: string | null;
}): string | null => {
  if (normType(n.type) === NOTIFICATION_TYPES.PRESCRIPTION_READY) {
    const id = typeof n.prescriptionId === 'string' ? n.prescriptionId.trim() : '';
    return id ? `/patient/prescriptions?id=${encodeURIComponent(id)}` : '/patient/prescriptions';
  }
  if (n.orderId) return `/patient/orders/${n.orderId}`;
  return null;
};

/**
 * Notification bodies come from the API with raw database ids and unformatted amounts
 * ("Invoice #bd100d5d-fa22-... is ready", "RWF 45000"). Shorten ids to their last six
 * characters and format the money so a notification reads like a message, not a log line.
 */
export const readableMessage = (message: string): string =>
  message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id) => '#' + id.slice(-6).toUpperCase())
    .replace(/RWF\s*(\d[\d,]*)/g, (_, n: string) => formatCurrency(Number(n.replace(/,/g, ''))));

/** "just now", "5 min ago", "3 h ago", "2 d ago", else a short date. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const mins = Math.floor((now - t) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatKigaliDate(t, uiLang(), { year: false });
}
