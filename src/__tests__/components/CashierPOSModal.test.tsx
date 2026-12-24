import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import CashierPOSModal, { CashierOrder } from '@/components/staff/CashierPOSModal';
import api from '@/lib/api';
import toast from 'react-hot-toast';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, f?: string) => (typeof f === 'string' ? f : k) }),
}));
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
}));
jest.mock('react-hot-toast', () => {
  const fn: any = jest.fn();
  fn.error = jest.fn();
  fn.success = jest.fn();
  return { __esModule: true, default: fn };
});

const order: CashierOrder = {
  id: 'abcdef12-0000-0000-0000-000000000000',
  status: 'PENDING_PAYMENT',
  total: 5000,
  patient: { firstName: 'A', lastName: 'B' },
  orderItems: [{ quantity: 1, price: 5000, medication: { name: 'X' } }],
};

const httpError = (status: number) =>
  Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { message: 'raw' } } });

function setup() {
  render(<CashierPOSModal open onClose={jest.fn()} order={order} cashierName="C" onAdvance={jest.fn()} />);
  fireEvent.click(screen.getByText('cashier.verifyTransaction'));
}

beforeEach(() => jest.clearAllMocks());

describe('CashierPOSModal verify', () => {
  it('settles with POST and never GET', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { success: true } });
    setup();
    await screen.findByText('cashier.closeAndAdvance');
    expect(api.post).toHaveBeenCalledWith(`/payments/verify/${order.id}`);
    expect(api.get).not.toHaveBeenCalled();
  });

  it('does not show confirmed when the provider payment is still pending', async () => {
    (api.post as jest.Mock).mockResolvedValue({ data: { success: false, message: 'pending' } });
    setup();
    await waitFor(() => expect(toast).toHaveBeenCalledWith('cashier.verifyStillPending'));
    expect(screen.queryByText('cashier.confirmed')).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it.each([
    [404, 'cashier.verifyNotFound'],
    [403, 'cashier.verifyForbidden'],
    [409, 'cashier.verifyConflict'],
    [400, 'cashier.verifyProviderUnavailable'],
  ])('maps HTTP %i to a friendly message', async (status, key) => {
    (api.post as jest.Mock).mockRejectedValue(httpError(status));
    setup();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(key));
    expect(screen.queryByText('cashier.confirmed')).not.toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });
});
