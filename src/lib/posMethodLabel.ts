// Counter-facing wording for the payment method values the POS sends to the API.
// The values stay as they are; the screen never names a payment provider or network.
type Translate = (...args: any[]) => any;

export function posMethodLabel(method?: string | null, t?: Translate): string {
  const tr = (key: string, en: string): string => (t ? String(t(key, en)) : en);
  switch ((method ?? '').toUpperCase()) {
    case 'CASH':
      return tr('posMethod.cash', 'Cash');
    case 'MTN_MOMO':
    case 'MOBILE_MONEY':
    case 'FLUTTERWAVE':
    case 'ONLINE':
      return tr('posMethod.online', 'Online payment');
    case 'AIRTEL_MONEY':
      return tr('posMethod.otherOnline', 'Other online payment');
    case 'CARD':
      return tr('posMethod.card', 'Card');
    case 'INSURANCE':
      return tr('posMethod.insurance', 'Insurance');
    default:
      return (method ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  }
}
