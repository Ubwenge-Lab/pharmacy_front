/**
 * Payment policy for the web app.
 *
 * E-Vuze is cash only: patients pay at the pharmacy counter when they collect, and the
 * screens never name a payment provider or network. The back-end still accepts the other
 * method values (old orders and receipts carry them), so they stay in the types and are
 * shown only through `paymentMethodLabel` / `posMethodLabel` as neutral wording.
 *
 * Online payment screens (phone number, pay now, one-time code) are switched off by
 * `ONLINE_PAYMENTS_ENABLED`. Turn them on for a build with NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS=true.
 */
export function onlinePaymentsEnabled(value: string | undefined = process.env.NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS): boolean {
  return String(value ?? '').trim().toLowerCase() === 'true';
}

export const ONLINE_PAYMENTS_ENABLED = onlinePaymentsEnabled();

/** Method values the counter till offers. Cash only; historic receipts with other values still render. */
export const POS_PAYMENT_METHODS = ['CASH'] as const;
