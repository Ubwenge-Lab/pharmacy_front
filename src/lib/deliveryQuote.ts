import api from '@/lib/api';
import { DELIVERY_FEE_ESTIMATE_RWF } from '@/lib/constants';

/**
 * Delivery fee for the basket, from GET /orders/quote. The backend is the
 * authority; the constant is only a fallback so checkout never blocks on the quote.
 */
export async function fetchDeliveryFee(type: 'DELIVERY' | 'PICKUP'): Promise<number> {
  if (type === 'PICKUP') return 0;
  try {
    const res = await api.get('/orders/quote', { params: { type } });
    const fee = Number(res.data?.deliveryFee);
    return Number.isFinite(fee) && fee >= 0 ? fee : DELIVERY_FEE_ESTIMATE_RWF;
  } catch {
    return DELIVERY_FEE_ESTIMATE_RWF;
  }
}
