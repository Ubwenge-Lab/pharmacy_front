// Counter-facing wording for the payment method values the POS sends to the API.
// The values stay as they are; the screen never names a payment provider or network.
export function posMethodLabel(method?: string | null): string {
  switch ((method ?? '').toUpperCase()) {
    case 'CASH':
      return 'Cash';
    case 'MTN_MOMO':
    case 'MOBILE_MONEY':
    case 'FLUTTERWAVE':
    case 'ONLINE':
      return 'Online payment';
    case 'AIRTEL_MONEY':
      return 'Other online payment';
    case 'CARD':
      return 'Card';
    case 'INSURANCE':
      return 'Insurance';
    default:
      return (method ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  }
}
