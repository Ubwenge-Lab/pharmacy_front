// Raw status values from the API are logic: never change or lowercase them for comparisons.
// This file only maps a raw value to the dictionary key of its display label.

export const STATUS_LABEL_KEYS: Readonly<Record<string, string>> = {
  PENDING: 'status.pending',
  ACCEPTED: 'status.accepted',
  PREPARING: 'status.preparing',
  OUT_FOR_DELIVERY: 'status.outForDelivery',
  READY_FOR_PICKUP: 'status.readyForPickup',
  READY_FOR_CHECKOUT: 'status.readyForCheckout',
  DELIVERED: 'status.delivered',
  COMPLETED: 'status.completed',
  CANCELLED: 'status.cancelled',
  CANCELED: 'status.cancelled',
  APPROVED: 'status.approved',
  REJECTED: 'status.rejected',
  CLOCKED_IN: 'status.clockedIn',
  CLOCKED_OUT: 'status.clockedOut',
  ACTIVE: 'status.active',
  INACTIVE: 'status.inactive',
  IN_STOCK: 'status.inStock',
  LOW_STOCK: 'status.lowStock',
  OUT_OF_STOCK: 'status.outOfStock',
  OPEN: 'status.open',
  CLOSED: 'status.closed',
  PAID: 'status.paid',
  UNPAID: 'status.unpaid',
  PARTIALLY_PAID: 'status.partiallyPaid',
  PARTIAL: 'status.partiallyPaid',
  INSURANCE_PENDING: 'status.insurancePending',
  REFUNDED: 'status.refunded',
  SCHEDULED: 'status.scheduled',
  CONFIRMED: 'status.confirmed',
  CHECKED_IN: 'status.checkedIn',
  IN_PROGRESS: 'status.inProgress',
  NO_SHOW: 'status.noShow',
  EXPIRED: 'status.expired',
  USED: 'status.used',
  INVITED: 'status.invited',
  SUSPENDED: 'status.suspended',
  WAITING: 'status.waiting',
  ADMITTED: 'status.admitted',
  DISCHARGED: 'status.discharged',
  VERIFIED: 'status.verified',
  UNKNOWN: 'status.unknown',
  ATTACHED: 'status.attached',
  PICKUP: 'status.typePickup',
  DELIVERY: 'status.typeDelivery',
};

// Structural type so both react-i18next's TFunction and the test mock fit.
type Translate = (...args: any[]) => any;

/** English fallback for a value we have no key for: "OUT_FOR_DELIVERY" becomes "Out for delivery". */
export function humanizeStatus(value?: string | null): string {
  const s = (value ?? '').toString().trim().toLowerCase().replace(/[_\s]+/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Label key for a raw status, or undefined when the value is not a known status. */
export function statusLabelKey(value?: string | null): string | undefined {
  if (!value) return undefined;
  return STATUS_LABEL_KEYS[String(value).trim().toUpperCase().replace(/[\s-]+/g, '_')];
}

/** Display label for a raw status. Unknown values fall back to readable English, never a raw constant. */
export function statusLabel(t: Translate, value?: string | null, fallback?: string): string {
  const key = statusLabelKey(value);
  if (key) return String(t(key, humanizeStatus(value)));
  return value ? humanizeStatus(value) : (fallback ?? '');
}

const ROLE_KEYS: Readonly<Record<string, string>> = {
  PHARMACIST: 'role.pharmacist',
  CASHIER: 'role.cashier',
  STAFF: 'role.staff',
  BRANCH_MANAGER: 'role.branchManager',
  PHARMACY: 'role.pharmacy',
  PHARMACY_OWNER: 'role.pharmacy',
  DOCTOR: 'role.doctor',
  NURSE: 'role.nurse',
  RECEPTIONIST: 'role.receptionist',
  HOSPITAL_ADMIN: 'role.hospitalAdmin',
  PATIENT: 'role.patient',
  SUPER_ADMIN: 'role.superAdmin',
  SYSTEM_ADMIN: 'role.systemAdmin',
};

/** Display label for a raw role value (the value itself is logic and is never changed). */
export function roleLabel(t: Translate, value?: string | null, fallback = ''): string {
  const raw = (value ?? '').toString().trim().toUpperCase().replace(/[\s-]+/g, '_');
  const key = ROLE_KEYS[raw];
  if (key) return String(t(key, humanizeStatus(raw)));
  return raw ? humanizeStatus(raw) : fallback;
}

/** Display label for an appointment visit type (IN_PERSON, ONLINE and similar). Raw values stay for logic. */
export function visitTypeLabel(t: Translate, value?: string | null): string {
  const raw = (value ?? '').toString().trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (!raw) return '';
  if (raw === 'IN_PERSON') return String(t('booking.inPerson', 'In person'));
  if (raw === 'ONLINE' || raw === 'VIDEO' || raw === 'TELEMEDICINE') return String(t('hosA.videoCall', 'Video call'));
  return humanizeStatus(raw);
}
