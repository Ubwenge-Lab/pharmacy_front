import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { initI18n } from '../verification/testkit';

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockReplace = jest.fn();
let mockUser: Record<string, unknown> | null = { role: 'CASHIER', email: 'c@x.rw' };

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
  unwrapData: (d: unknown) => (Array.isArray(d) ? d : (d as { data?: unknown[] })?.data ?? []),
}));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: mockReplace }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, loading: false, logout: jest.fn() }) }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

import CounterPOS from '@/components/counter/CounterPOS';
import CashierGate from '@/components/counter/CashierGate';

const MEDS = [
  { id: 'm1', name: 'Paracetamol 500mg', price: 500, quantity: 10, barcode: '6001234567890' },
  { id: 'm2', name: 'Amoxicillin 250mg', price: 1200, quantity: 5 },
];

let clock = 0;
beforeAll(initI18n);
beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { role: 'CASHIER', email: 'c@x.rw' };
  clock = 1000;
  jest.spyOn(performance, 'now').mockImplementation(() => clock);
  mockGet.mockImplementation((url: string) => {
    if (url.startsWith('/pos/sales/')) {
      return Promise.resolve({ data: { id: 's1', saleNumber: 'S-1', total: 500, subtotal: 500, paymentMethod: 'CASH', amountReceived: 1000, change: 500, items: [{ name: 'Paracetamol 500mg', quantity: 1, unitPrice: 500, total: 500 }] } });
    }
    return Promise.resolve({ data: MEDS });
  });
  mockPost.mockResolvedValue({ data: { id: 's1', total: 500, change: 500 } });
});
afterEach(() => jest.restoreAllMocks());

async function ready() {
  render(<CounterPOS />);
  await screen.findByText('Paracetamol 500mg');
  return screen.getByRole('searchbox');
}

const key = (el: Element, k: string, gap: number) => {
  clock += gap;
  fireEvent.keyDown(el, { key: k });
};

describe('counter till', () => {
  test('search field is focused on load', async () => {
    const search = await ready();
    expect(search).toHaveFocus();
  });

  test('a fast wedge scan plus Enter adds the product and clears the field', async () => {
    const search = await ready();
    for (const ch of '6001234567890') key(search, ch, 10);
    key(search, 'Enter', 10);
    await waitFor(() => expect(screen.getByTestId('counter-total')).toHaveTextContent('500 RWF'));
    expect(search).toHaveValue('');
  });

  test('a person typing slowly then Enter does not count as a scan', async () => {
    const search = await ready();
    for (const ch of '6001234567890') key(search, ch, 300);
    key(search, 'Enter', 300);
    expect(screen.getByTestId('counter-total')).toHaveTextContent('0 RWF');
  });

  test('an unknown scanned code is shown in the search box and says so', async () => {
    const search = await ready();
    for (const ch of '9999999') key(search, ch, 10);
    key(search, 'Enter', 10);
    await waitFor(() => expect(search).toHaveValue('9999999'));
    expect(screen.getByText(/No product has the code 9999999/)).toBeInTheDocument();
  });

  test('cash tendered gives change, or what is still to pay', async () => {
    await ready();
    fireEvent.click(screen.getByText('Paracetamol 500mg'));
    fireEvent.click(screen.getAllByText('Paracetamol 500mg')[0]);
    const cash = screen.getByLabelText('Cash received');
    fireEvent.change(cash, { target: { value: '600' } });
    expect(screen.getByTestId('counter-short')).toHaveTextContent('400 RWF');
    expect(screen.getByRole('button', { name: /Complete sale/ })).toBeDisabled();
    fireEvent.change(cash, { target: { value: '2000' } });
    expect(screen.getByTestId('counter-change')).toHaveTextContent('1,000 RWF');
    expect(screen.getByRole('button', { name: /Complete sale/ })).toBeEnabled();
  });

  test('completing a sale posts cash only and shows a printable receipt, then New walk-in sale resets', async () => {
    await ready();
    fireEvent.click(screen.getByText('Paracetamol 500mg'));
    fireEvent.change(screen.getByLabelText('Cash received'), { target: { value: '1000' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Complete sale/ }));
    });
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    expect(mockPost).toHaveBeenCalledWith('/pos/sales', {
      items: [{ medicationId: 'm1', quantity: 1 }],
      paymentMethod: 'CASH',
      amountReceived: 1000,
    });
    const slip = await screen.findByText('E-Vuze Pharmacy');
    expect(slip.closest('#receipt-print')).not.toBeNull();
    expect(slip.closest('.receipt-slip')).not.toBeNull();
    expect(document.body.classList.contains('paper-80')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: '58 mm' }));
    expect(document.body.classList.contains('paper-58')).toBe(true);
    expect(document.body.classList.contains('paper-80')).toBe(false);
    const printSpy = jest.spyOn(window, 'print').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: /Print receipt/ }));
    expect(printSpy).toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'New walk-in sale' }).pop()!);
    expect(screen.queryByText('E-Vuze Pharmacy')).toBeNull();
    expect(screen.getByTestId('counter-total')).toHaveTextContent('0 RWF');
    expect(document.body.classList.contains('paper-58')).toBe(false);
  });

  test('camera scan is hidden when BarcodeDetector is missing', async () => {
    await ready();
    expect(screen.queryByRole('button', { name: /Scan with camera/ })).toBeNull();
  });

  test('camera scan shows when BarcodeDetector and getUserMedia exist', async () => {
    (window as unknown as { BarcodeDetector: unknown }).BarcodeDetector = class {};
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: jest.fn() } });
    await ready();
    expect(screen.getByRole('button', { name: /Scan with camera/ })).toBeInTheDocument();
    delete (window as unknown as { BarcodeDetector?: unknown }).BarcodeDetector;
  });
});

describe('cashier gate', () => {
  test('cashier sees the page, a patient is redirected home, signed-out goes to login with next', () => {
    mockUser = { role: 'CASHIER' };
    const { unmount } = render(<CashierGate><div>till</div></CashierGate>);
    expect(screen.getByText('till')).toBeInTheDocument();
    unmount();

    mockUser = { role: 'PATIENT' };
    const r2 = render(<CashierGate><div>till</div></CashierGate>);
    expect(screen.queryByText('till')).toBeNull();
    expect(mockReplace).toHaveBeenCalledWith('/patient/dashboard');
    r2.unmount();

    mockUser = null;
    render(<CashierGate><div>till</div></CashierGate>);
    expect(mockReplace).toHaveBeenCalledWith('/login?next=%2Fcashier');
  });
});

describe('cashier route metadata', () => {
  test('points at its own manifest and covers the safe area', async () => {
    const mod = await import('@/app/cashier/layout');
    expect(mod.metadata.manifest).toBe('/cashier.webmanifest');
    expect(mod.viewport.viewportFit).toBe('cover');
  });
});
