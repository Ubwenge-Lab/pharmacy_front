// Separate file: the flag is read when the module loads, so it is set before any import.
process.env.NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS = 'true';

import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: {
    get: jest.fn().mockResolvedValue({
      data: {
        id: 'o1', orderNumber: 'N1', status: 'ACCEPTED', type: 'PICKUP', total: 1800, subtotal: 1800, paymentMethod: 'MTN_MOMO',
        paymentStatus: 'PENDING', createdAt: '2026-12-01T10:00:00Z', pharmacy: { name: 'Sample Pharmacy' }, orderItems: [],
      },
    }),
    post: jest.fn(),
  },
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }) }));
jest.mock('next/link', () => ({ __esModule: true, default: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a> }));
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), useParams: () => ({ id: 'o1' }), usePathname: () => '/', useSearchParams: () => new URLSearchParams() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { ONLINE_PAYMENTS_ENABLED } = require('@/lib/payments');
const OrderPage = require('@/app/patient/orders/[id]/page').default;

test('NEXT_PUBLIC_ENABLE_ONLINE_PAYMENTS=true brings the payment form back', async () => {
  expect(ONLINE_PAYMENTS_ENABLED).toBe(true);
  render(<OrderPage />);
  expect(await screen.findByLabelText(/phone number for the payment/i)).toBeInTheDocument();
  expect(screen.queryByTestId('cash-at-pickup')).toBeNull();
});
