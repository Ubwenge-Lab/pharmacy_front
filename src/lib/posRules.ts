import axios from 'axios';

/** Default cap shown before the pharmacy setting loads (matches the server default). */
export const DEFAULT_DISCOUNT_CAP_PERCENT = 10;

export type GatePurpose = 'DISCOUNT' | 'RX';

export interface PosRuleError {
  code: string | null;
  message: string;
  capPercent?: number;
  requestedPercent?: number;
  items?: string[];
  status?: number;
}

/** Reads the stable error code the POS endpoint sends (see back-end docs/POS-RULES.md). */
export function parsePosError(err: unknown): PosRuleError {
  if (axios.isAxiosError(err)) {
    const d = (err.response?.data ?? {}) as Record<string, unknown>;
    const msg = Array.isArray(d.message) ? d.message.join(' ') : typeof d.message === 'string' ? d.message : err.message;
    return {
      code: typeof d.code === 'string' ? d.code : null,
      message: msg,
      capPercent: typeof d.capPercent === 'number' ? d.capPercent : undefined,
      requestedPercent: typeof d.requestedPercent === 'number' ? d.requestedPercent : undefined,
      items: Array.isArray(d.items) ? (d.items as unknown[]).filter((x): x is string => typeof x === 'string') : undefined,
      status: err.response?.status,
    };
  }
  return { code: null, message: err instanceof Error ? err.message : '' };
}

/** Discount as a percent of the subtotal, two decimals. 0 when there is nothing to take it from. */
export function discountPercent(amount: number, subtotal: number): number {
  if (!(subtotal > 0) || !(amount > 0)) return 0;
  return Math.round((amount * 10000) / subtotal) / 100;
}

/** Largest discount amount allowed without approval for a subtotal (whole amount, rounded down). */
export function capAmount(subtotal: number, capPercent: number): number {
  if (!(subtotal > 0) || !(capPercent > 0)) return 0;
  return Math.floor((subtotal * capPercent) / 100);
}

export type DiscountState = 'none' | 'withinCap' | 'overCap' | 'tooLarge';

/** What the till should say about a typed discount. The server stays the judge. */
export function discountState(amount: number, subtotal: number, capPercent: number): DiscountState {
  if (!(amount > 0)) return 'none';
  if (amount > subtotal) return 'tooLarge';
  return amount * 100 > subtotal * capPercent ? 'overCap' : 'withinCap';
}

/** Roles that may confirm prescription-only items or exceed the cap on their own sign-in. */
export const SELF_RX_ROLES = ['PHARMACIST', 'BRANCH_MANAGER'];
export const SELF_DISCOUNT_ROLES = ['BRANCH_MANAGER'];

/** A discount needs a reason of at least 3 characters. */
export const reasonOk = (reason: string): boolean => reason.trim().length >= 3;
