import { fetchDeliveryFee } from '@/lib/deliveryQuote';
import { DELIVERY_FEE_ESTIMATE_RWF } from '@/lib/constants';
import api from '@/lib/api';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn() } }));
const get = api.get as jest.Mock;

describe('fetchDeliveryFee', () => {
  beforeEach(() => get.mockReset());

  it('is free for pickup without calling the backend', async () => {
    expect(await fetchDeliveryFee('PICKUP')).toBe(0);
    expect(get).not.toHaveBeenCalled();
  });

  it('uses the quoted delivery fee', async () => {
    get.mockResolvedValue({ data: { type: 'DELIVERY', deliveryFee: 2500, flatDeliveryFee: 2500, currency: 'RWF' } });
    expect(await fetchDeliveryFee('DELIVERY')).toBe(2500);
    expect(get).toHaveBeenCalledWith('/orders/quote', { params: { type: 'DELIVERY' } });
  });

  it('falls back to the estimate when the quote fails or is malformed', async () => {
    get.mockRejectedValueOnce(new Error('down'));
    expect(await fetchDeliveryFee('DELIVERY')).toBe(DELIVERY_FEE_ESTIMATE_RWF);
    get.mockResolvedValueOnce({ data: {} });
    expect(await fetchDeliveryFee('DELIVERY')).toBe(DELIVERY_FEE_ESTIMATE_RWF);
  });
});
