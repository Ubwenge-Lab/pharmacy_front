import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));
const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a), patch: jest.fn() },
  unwrapData: (d: unknown) => (Array.isArray(d) ? d : (d as { data?: unknown[] })?.data ?? []),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }) }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useParams: () => ({ id: 'o1' }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/context/CartContext', () => ({
  useCart: () => ({
    items: [{ medicationId: 'm1', name: 'Amoxicillin', price: 900, quantity: 1, requiresPrescription: false }],
    getTotal: () => 900, clearCart: jest.fn(), pharmacyId: 'p1', branchId: 'b1',
  }),
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'CASHIER', email: 'c@x.rw' }, loading: false }) }));
jest.mock('@/lib/deliveryQuote', () => ({ fetchDeliveryFee: () => Promise.resolve(1000) }));

import { onlinePaymentsEnabled, ONLINE_PAYMENTS_ENABLED, POS_PAYMENT_METHODS } from '@/lib/payments';
import { paymentMethodLabel } from '@/lib/paymentLabel';
import { posMethodLabel } from '@/lib/posMethodLabel';
import StaffPos from '@/app/staff/pos/page';
import BranchPos from '@/app/branch/pos/page';
import ReceiptSlip from '@/components/counter/ReceiptSlip';
import OrderPage from '@/app/patient/orders/[id]/page';
import CheckoutPage from '@/app/patient/checkout/page';

const PROVIDER = /mtn|airtel|momo|mobile.?money|flutterwave|paypack|mpesa|orange.?money/i;
const t = ((k: string, f?: unknown) => (typeof f === 'string' ? f : k)) as never;

describe('payment policy flag', () => {
  test('defaults to off and only an explicit true turns it on', () => {
    expect(ONLINE_PAYMENTS_ENABLED).toBe(false);
    expect(onlinePaymentsEnabled(undefined)).toBe(false);
    expect(onlinePaymentsEnabled('')).toBe(false);
    expect(onlinePaymentsEnabled('false')).toBe(false);
    expect(onlinePaymentsEnabled('1')).toBe(false);
    expect(onlinePaymentsEnabled('true')).toBe(true);
    expect(onlinePaymentsEnabled(' TRUE ')).toBe(true);
  });
  test('the till offers cash only', () => {
    expect([...POS_PAYMENT_METHODS]).toEqual(['CASH']);
  });
});

describe('labels never name a provider (historic values still render)', () => {
  const values = ['CASH', 'MTN_MOMO', 'AIRTEL_MONEY', 'MOBILE_MONEY', 'FLUTTERWAVE', 'ONLINE', 'CARD', 'INSURANCE'];
  test.each(values)('%s', (v) => {
    expect(paymentMethodLabel(v, t)).not.toMatch(PROVIDER);
    expect(posMethodLabel(v)).not.toMatch(PROVIDER);
  });
  test('exact neutral wording', () => {
    expect(posMethodLabel('CASH')).toBe('Cash');
    expect(posMethodLabel('MTN_MOMO')).toBe('Online payment');
    expect(posMethodLabel('AIRTEL_MONEY')).toBe('Other online payment');
    expect(posMethodLabel('CARD')).toBe('Card');
    expect(posMethodLabel('INSURANCE')).toBe('Insurance');
    expect(paymentMethodLabel('MTN_MOMO', t)).toBe('Online payment');
  });
  test('an old receipt keeps its method line', () => {
    render(<ReceiptSlip receipt={{ saleNumber: 'S-1', total: 500, paymentMethod: 'AIRTEL_MONEY', items: [] } as never} />);
    expect(screen.getByText('Other online payment')).toBeInTheDocument();
  });
});

describe('no user-facing string names a provider (en, fr, rw)', () => {
  test.each(['en', 'fr', 'rw'])('%s dictionary', (lang) => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/lib/i18n', `${lang}.ts`), 'utf8');
    expect(src.match(PROVIDER)).toBeNull();
  });
});

describe('counter tills', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockGet.mockResolvedValue({ data: [{ id: 'm1', name: 'Paracetamol', price: 500, quantity: 5 }] });
  });
  test('staff POS lists Cash only', async () => {
    render(<StaffPos />);
    await screen.findByText('Paracetamol');
    const group = screen.getByRole('group', { name: 'Payment method' });
    const labels = Array.from(group.querySelectorAll('button')).map((b) => b.textContent);
    expect(labels).toEqual(['Cash']);
    expect(group.textContent).not.toMatch(/online|card|insurance|mtn|airtel/i);
  });
  test('branch POS lists Cash only', async () => {
    render(<BranchPos />);
    const group = await screen.findByRole('group', { name: 'Payment method' });
    expect(Array.from(group.querySelectorAll('button')).map((b) => b.textContent)).toEqual(['Cash']);
  });
});

describe('patient payment UI is hidden while online payments are off', () => {
  test('order page shows the cash note, no pay button, phone field or code field', async () => {
    mockGet.mockReset();
    mockGet.mockResolvedValue({
      data: {
        id: 'o1', orderNumber: 'N1', status: 'ACCEPTED', type: 'PICKUP', total: 1800, subtotal: 1800, paymentMethod: 'MTN_MOMO',
        paymentStatus: 'PENDING', createdAt: '2026-12-01T10:00:00Z', pharmacy: { name: 'Sample Pharmacy' }, orderItems: [],
      },
    });
    render(<OrderPage />);
    expect(await screen.findByTestId('cash-at-pickup')).toHaveTextContent('Pay cash at pickup');
    expect(screen.queryByLabelText(/phone number for the payment/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /pay/i })).toBeNull();
    expect(screen.queryByLabelText(/enter the code/i)).toBeNull();
    expect(document.body.textContent).not.toMatch(PROVIDER);
    expect(screen.getByText('Online payment')).toBeInTheDocument(); // the old method value, neutral wording
  });

  test('a delivery order says pay cash on delivery, not pickup', async () => {
    mockGet.mockReset();
    mockGet.mockResolvedValue({
      data: {
        id: 'o2', orderNumber: 'N2', status: 'ACCEPTED', type: 'DELIVERY', total: 2800, subtotal: 1800, paymentMethod: 'MTN_MOMO',
        paymentStatus: 'PENDING', createdAt: '2026-12-01T10:00:00Z', pharmacy: { name: 'Sample Pharmacy' }, orderItems: [],
      },
    });
    render(<OrderPage />);
    const note = await screen.findByTestId('cash-at-pickup');
    expect(note).toHaveTextContent('Pay cash on delivery');
    expect(note).not.toHaveTextContent(/pickup/i);
    expect(document.body.textContent).not.toMatch(PROVIDER);
  });

  test('checkout shows the cash note and no payment radio group', async () => {
    render(<CheckoutPage />);
    expect(await screen.findByTestId('cash-only-note')).toHaveTextContent('Pay cash at pickup');
    expect(screen.queryAllByRole('radio', { name: /online payment|card|insurance/i })).toHaveLength(0);
    expect(screen.queryByText('Online payment')).toBeNull();
    expect(document.body.textContent).not.toMatch(/debit \/ credit|insurance/i);
    expect(document.body.textContent).not.toMatch(PROVIDER);
  });
});
