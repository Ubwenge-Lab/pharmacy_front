/**
 * Shared, defensive helpers for notification `type`. The server can add a type at
 * any time (PRESCRIPTION_REQUEST_RECEIVED is the latest), so every screen must
 * treat a missing or unknown type as "show the title/message the server sent with
 * a generic bell" rather than crash or print "undefined".
 */

export const NOTIFICATION_TYPES = {
  PRESCRIPTION_REQUEST_RECEIVED: 'PRESCRIPTION_REQUEST_RECEIVED',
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
