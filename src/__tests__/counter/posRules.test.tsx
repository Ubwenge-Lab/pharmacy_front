import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { initI18n } from '../verification/testkit';
import { capAmount, discountPercent, discountState, parsePosError } from '@/lib/posRules';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPut = jest.fn();
let mockUser: Record<string, unknown> | null = { role: 'CASHIER', email: 'c@x.rw' };

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    put: (...a: unknown[]) => mockPut(...a),
  },
  unwrapData: (d: unknown) => (Array.isArray(d) ? d : (d as { data?: unknown[] })?.data ?? []),
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, loading: false, logout: jest.fn() }) }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

import CounterPOS from '@/components/counter/CounterPOS';
import { PosCapSetting } from '@/components/pos/PosCapSetting';

const MEDS = [
  { id: 'm1', name: 'Paracetamol 500mg', price: 1000, quantity: 10 },
  { id: 'm2', name: 'Amoxicillin 250mg', price: 2000, quantity: 5, requiresPrescription: true },
];

function apiError(status: number, data: Record<string, unknown>) {
  const err = new AxiosError('failed');
  err.response = { status, data, statusText: '', headers: {}, config: {} as never };
  return err;
}

beforeAll(initI18n);
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { role: 'CASHIER', email: 'c@x.rw' };
  mockGet.mockImplementation((url: string) => {
    if (url === '/pos/settings') return Promise.resolve({ data: { discountCapPercent: 10, canEdit: false } });
    if (url.startsWith('/pos/sales/')) return Promise.resolve({ data: { id: 's1', saleNumber: 'S-1', total: 900, subtotal: 1000, discount: 100, paymentMethod: 'CASH', amountReceived: 1000, change: 100, items: [] } });
    return Promise.resolve({ data: MEDS });
  });
  mockPost.mockResolvedValue({ data: { id: 's1', total: 900, change: 100 } });
});

describe('pos rules helpers', () => {
  test('percent, cap amount and state use the same arithmetic as the server', () => {
    expect(discountPercent(501, 5000)).toBe(10.02);
    expect(discountPercent(0, 5000)).toBe(0);
    expect(capAmount(5000, 10)).toBe(500);
    expect(discountState(500, 5000, 10)).toBe('withinCap');
    expect(discountState(501, 5000, 10)).toBe('overCap');
    expect(discountState(6000, 5000, 10)).toBe('tooLarge');
    expect(discountState(0, 5000, 10)).toBe('none');
  });

  test('parsePosError reads the stable code and extras', () => {
    const p = parsePosError(apiError(403, { code: 'DISCOUNT_APPROVAL_REQUIRED', message: 'm', capPercent: 10, requestedPercent: 20 }));
    expect(p).toMatchObject({ code: 'DISCOUNT_APPROVAL_REQUIRED', capPercent: 10, requestedPercent: 20, status: 403 });
    expect(parsePosError(new Error('x')).code).toBeNull();
  });
});

async function addAndOpenDiscount(name = 'Paracetamol 500mg') {
  render(<CounterPOS />);
  fireEvent.click(await screen.findByText(name));
  const amount = await screen.findByLabelText(/Discount \(RWF\)/);
  return amount;
}

describe('counter discount and approval flow', () => {
  test('a discount needs a reason before the sale can be completed, and is sent with it', async () => {
    const amount = await addAndOpenDiscount();
    fireEvent.change(amount, { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Cash received'), { target: { value: '1000' } });
    const complete = screen.getByRole('button', { name: /Complete sale/ });
    expect(complete).toBeDisabled();
    expect(screen.getByTestId('counter-total')).toHaveTextContent('900');

    fireEvent.change(screen.getByLabelText('Reason for the discount'), { target: { value: 'Loyal customer' } });
    expect(complete).toBeEnabled();
    fireEvent.click(complete);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][1]).toMatchObject({ discount: 100, discountReason: 'Loyal customer', amountReceived: 1000, paymentMethod: 'CASH' });
    expect(mockPost.mock.calls[0][1].approval).toBeUndefined();
  });

  test('above the cap the manager prompt opens, a wrong sign-in stays open with the error, a good one completes', async () => {
    const amount = await addAndOpenDiscount();
    fireEvent.change(amount, { target: { value: '300' } });
    expect(screen.getByText(/above the 10% cap/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Reason for the discount'), { target: { value: 'Staff family' } });
    fireEvent.change(screen.getByLabelText('Cash received'), { target: { value: '700' } });

    mockPost.mockRejectedValueOnce(apiError(403, { code: 'DISCOUNT_APPROVAL_REQUIRED', message: 'needs approval', capPercent: 10, requestedPercent: 30 }));
    fireEvent.click(screen.getByRole('button', { name: /Complete sale/ }));

    const dialog = await screen.findByRole('dialog', { name: 'Manager approval needed' });
    expect(dialog).toHaveTextContent('30%');
    const email = screen.getByLabelText('Approver email');
    const secret = screen.getByLabelText('Approver password');
    expect(secret).toHaveAttribute('type', 'password');
    const submit = screen.getByRole('button', { name: 'Approve and complete sale' });
    expect(submit).toBeDisabled();

    fireEvent.change(email, { target: { value: 'boss@example.com' } });
    fireEvent.change(secret, { target: { value: ['not', 'real'].join('-') } });
    mockPost.mockRejectedValueOnce(apiError(403, { code: 'APPROVAL_INVALID', message: 'bad' }));
    fireEvent.click(submit);
    expect(await screen.findByRole('alert')).toHaveTextContent(/did not work/);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    mockPost.mockResolvedValueOnce({ data: { id: 's1', total: 700, change: 0 } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve and complete sale' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Manager approval needed' })).not.toBeInTheDocument());
    const last = mockPost.mock.calls[mockPost.mock.calls.length - 1][1];
    expect(last.approval).toMatchObject({ email: 'boss@example.com' });
    expect(last.discount).toBe(300);
  });

  test('a branch manager is told the discount is recorded under their approval, and no prompt is needed', async () => {
    mockUser = { role: 'BRANCH_MANAGER', email: 'm@x.rw' };
    const amount = await addAndOpenDiscount();
    fireEvent.change(amount, { target: { value: '300' } });
    expect(screen.getByText(/recorded under your approval/)).toBeInTheDocument();
  });

  test('a prescription-only item without a prescription asks for a pharmacist, and sends the confirmation', async () => {
    render(<CounterPOS />);
    fireEvent.click(await screen.findByText('Amoxicillin 250mg'));
    fireEvent.change(await screen.findByLabelText('Cash received'), { target: { value: '2000' } });
    mockPost.mockRejectedValueOnce(apiError(400, { code: 'RX_REQUIRED', message: 'rx', items: ['Amoxicillin 250mg'] }));
    fireEvent.click(screen.getByRole('button', { name: /Complete sale/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Pharmacist confirmation needed' });
    expect(dialog).toHaveTextContent('Amoxicillin 250mg');
    fireEvent.change(screen.getByLabelText('Approver email'), { target: { value: 'ph@example.com' } });
    fireEvent.change(screen.getByLabelText('Approver password'), { target: { value: ['x', 'y', 'z'].join('') } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve and complete sale' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1]).toMatchObject({ pharmacistConfirmed: true, approval: { email: 'ph@example.com' } });
  });

  test('a pharmacist only confirms, with no sign-in fields', async () => {
    mockUser = { role: 'PHARMACIST', email: 'p@x.rw' };
    render(<CounterPOS />);
    fireEvent.click(await screen.findByText('Amoxicillin 250mg'));
    fireEvent.change(await screen.findByLabelText('Cash received'), { target: { value: '2000' } });
    mockPost.mockRejectedValueOnce(apiError(400, { code: 'RX_REQUIRED', message: 'rx', items: ['Amoxicillin 250mg'] }));
    fireEvent.click(screen.getByRole('button', { name: /Complete sale/ }));
    await screen.findByRole('dialog', { name: 'Confirm prescription-only items' });
    expect(screen.queryByLabelText('Approver email')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'I confirm' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][1]).toMatchObject({ pharmacistConfirmed: true });
    expect(mockPost.mock.calls[1][1].approval).toBeUndefined();
  });
});

describe('discount cap setting', () => {
  test('is hidden for counter staff', async () => {
    const { container } = render(<PosCapSetting />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith('/pos/settings'));
    expect(container).toBeEmptyDOMElement();
  });

  test('a manager can change it and gets a status message; out-of-range is blocked', async () => {
    mockGet.mockResolvedValue({ data: { discountCapPercent: 10, canEdit: true } });
    mockPut.mockResolvedValue({ data: { discountCapPercent: 15, canEdit: true } });
    render(<PosCapSetting />);
    const input = await screen.findByLabelText(/Discount limit without approval/);
    fireEvent.change(input, { target: { value: '150' } });
    expect(screen.getByRole('button', { name: 'Save limit' })).toBeDisabled();
    fireEvent.change(input, { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save limit' }));
    await waitFor(() => expect(mockPut).toHaveBeenCalledWith('/pos/settings', { discountCapPercent: 15 }));
    expect(await screen.findByRole('status')).toHaveTextContent(/Saved/);
  });
});
