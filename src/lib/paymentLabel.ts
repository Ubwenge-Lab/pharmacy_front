import type { TFunction } from 'i18next';

/**
 * Patient-facing wording for a payment method value. E-Vuze is cash-only and never
 * names a payment provider or network, so every online or mobile value reads as
 * "Online payment". The API values themselves are unchanged.
 */
const ONLINE = new Set(['MTN_MOMO', 'AIRTEL_MONEY', 'MOBILE_MONEY', 'FLUTTERWAVE', 'ONLINE']);

export function paymentMethodLabel(method: string | null | undefined, t: TFunction): string {
  const m = String(method ?? '').toUpperCase();
  if (!m) return '';
  if (ONLINE.has(m)) return t('payLabel.online', 'Online payment');
  if (m === 'CASH') return t('payLabel.cash', 'Cash at pickup');
  if (m === 'CARD') return t('payLabel.card', 'Card');
  if (m === 'INSURANCE') return t('payLabel.insurance', 'Insurance');
  return m.charAt(0) + m.slice(1).toLowerCase().replace(/_/g, ' ');
}
