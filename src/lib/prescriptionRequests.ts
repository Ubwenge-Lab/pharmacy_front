/**
 * Patient prescriptions (GET /prescription-requests, GET /prescription-requests/:id).
 *
 * Every field the doctor-prescription work added is optional here: an older
 * server that returns only the scan fields must still render. Doctor ids look
 * like EVUZE-PRESC-2026-123456, so an id is never UUID-validated.
 */
import type { AxiosInstance } from 'axios';
import axios from 'axios';

export type DispenseStatus = 'PENDING' | 'HOSPITAL_DISPENSED' | 'DISPATCHED_TO_PHARMACY' | 'FULFILLED';

export interface RxItem {
  id?: string;
  medicationName?: string | null;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  quantity?: number | null;
  matchedMedicationId?: string | null;
  available?: boolean;
  instructions?: string | null;
  dispenseStatus?: DispenseStatus | string | null;
  isHospitalMed?: boolean;
  pharmacyId?: string | null;
  orderable?: boolean;
}

export interface SuggestedPharmacy {
  pharmacyId: string;
  branchId: string;
  name: string;
  distanceKm?: number | null;
}

export interface PrescriptionRequest {
  id: string;
  status?: 'PENDING' | 'APPROVED' | 'REJECTED' | string;
  rejectionReason?: string | null;
  createdAt?: string | null;
  source?: 'SCAN' | 'DOCTOR' | string;
  doctor?: { id: string; name: string } | null;
  hospital?: { id: string; name: string } | null;
  diagnosis?: string | null;
  refillsAllowed?: number | null;
  refillsRemaining?: number | null;
  expiresAt?: string | null;
  expired?: boolean;
  canOrder?: boolean;
  branch?: { id: string; name: string; address?: string; pharmacyId?: string; pharmacyName?: string } | null;
  items?: RxItem[];
  order?: { id: string; orderNumber?: string; status?: string } | null;
  suggestedPharmacy?: SuggestedPharmacy | null;
}

export type LineState = 'ready' | 'hospital' | 'sent' | 'fulfilled' | 'unavailable';

export const isDoctorRx = (rx: PrescriptionRequest): boolean => rx.source === 'DOCTOR';

/** Per-line state shown to the patient. Hospital/pharmacy/fulfilled states win over orderable. */
export function lineState(item: RxItem, rx?: Pick<PrescriptionRequest, 'expired'>): LineState {
  if (item.dispenseStatus === 'FULFILLED') return 'fulfilled';
  if (item.dispenseStatus === 'DISPATCHED_TO_PHARMACY') return 'sent';
  if (item.dispenseStatus === 'HOSPITAL_DISPENSED' || item.isHospitalMed === true) return 'hospital';
  if (item.orderable === true && !rx?.expired) return 'ready';
  return 'unavailable';
}

/** Lines to put on the order: orderable ones with a matched medicine, quantity capped at what was prescribed. */
export function orderableLines(rx: PrescriptionRequest): { medicationId: string; quantity: number }[] {
  if (rx.expired || rx.canOrder !== true) return [];
  const out: { medicationId: string; quantity: number }[] = [];
  for (const it of rx.items ?? []) {
    if (it.orderable !== true || !it.matchedMedicationId) continue;
    const q = Math.floor(Number(it.quantity));
    if (!Number.isFinite(q) || q < 1) continue;
    out.push({ medicationId: it.matchedMedicationId, quantity: q });
  }
  return out;
}

/** Pharmacy + branch to order from: the server's suggestion for doctor prescriptions, the request's own branch otherwise. */
export function orderTarget(rx: PrescriptionRequest): { pharmacyId: string; branchId: string; name: string } | null {
  const s = rx.suggestedPharmacy;
  if (s?.branchId && s.pharmacyId) return { pharmacyId: s.pharmacyId, branchId: s.branchId, name: s.name };
  const b = rx.branch;
  if (b?.id && b.pharmacyId) return { pharmacyId: b.pharmacyId, branchId: b.id, name: b.pharmacyName || b.name };
  return null;
}

export interface OrderPayload {
  prescriptionId: string;
  pharmacyId: string;
  branchId: string;
  type: 'PICKUP';
  paymentMethod: 'CASH';
  items: { medicationId: string; quantity: number }[];
}

export function buildOrderPayload(rx: PrescriptionRequest): OrderPayload | null {
  const target = orderTarget(rx);
  const items = orderableLines(rx);
  if (!target || items.length === 0) return null;
  return {
    prescriptionId: rx.id,
    pharmacyId: target.pharmacyId,
    branchId: target.branchId,
    type: 'PICKUP',
    paymentMethod: 'CASH',
    items,
  };
}

/** Which i18n key (under `prescriptions2`) explains why the patient cannot order, or null. */
export function cannotOrderReason(rx: PrescriptionRequest): 'expired' | 'used' | 'hospital' | 'unavailable' | 'pending' | 'rejected' | null {
  if (rx.canOrder === true && !rx.expired) return null;
  if (rx.status === 'REJECTED') return 'rejected';
  if (rx.status === 'PENDING') return 'pending';
  if (rx.order) return 'used';
  if (rx.expired) return 'expired';
  const items = rx.items ?? [];
  if (items.length > 0 && items.every((i) => lineState(i, rx) === 'hospital' || lineState(i, rx) === 'fulfilled' || lineState(i, rx) === 'sent')) {
    return 'hospital';
  }
  if (rx.canOrder === false && items.length > 0) return 'unavailable';
  return rx.canOrder === false ? 'unavailable' : null;
}

/** Maps the order API's refusals to a localisable key; null = show the server text / generic. */
export function orderErrorKey(error: unknown): 'expired' | 'used' | 'notOnRx' | null {
  if (!axios.isAxiosError(error)) return null;
  const status = error.response?.status;
  const msg = String((error.response?.data as { message?: unknown } | undefined)?.message ?? '').toLowerCase();
  if (status === 409) return 'used';
  if (status === 400) {
    if (msg.includes('expired')) return 'expired';
    if (msg.includes('prescri') || msg.includes('hospital') || msg.includes('quantity')) return 'notOnRx';
  }
  return null;
}

const unwrap = <T,>(data: unknown): T => {
  const d = data as { data?: unknown } | null;
  return (d && !Array.isArray(d) && typeof d === 'object' && 'data' in d && d.data !== undefined ? d.data : data) as T;
};

export async function fetchPrescriptionRequests(api: Pick<AxiosInstance, 'get'>): Promise<PrescriptionRequest[]> {
  const res = await api.get('/prescription-requests');
  const rows = unwrap<unknown>(res.data);
  return Array.isArray(rows) ? (rows as PrescriptionRequest[]).filter((r) => r && typeof r.id === 'string') : [];
}

export const prescriptionHref = (id?: string | null): string =>
  id ? `/patient/prescriptions?id=${encodeURIComponent(id)}` : '/patient/prescriptions';
