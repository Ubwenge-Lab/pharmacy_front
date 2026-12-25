import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));
const mockGet = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a), post: jest.fn() },
  unwrapData: (d: unknown) => (Array.isArray(d) ? d : []),
}));
jest.mock('react-hot-toast', () => ({ __esModule: true, default: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'BRANCH_MANAGER', branchId: 'b1' } }) }));

import BranchPos from '@/app/branch/pos/page';

function serve(summary: unknown) {
  mockGet.mockImplementation((url: string) =>
    Promise.resolve({ data: url.includes('sales/summary') ? summary : [{ id: 'm1', name: 'Paracetamol', category: 'Pain', price: 500, quantity: 5, requiresPrescription: false }] }));
}
beforeEach(() => mockGet.mockReset());

describe('branch POS daily summary', () => {
  test.each([['an empty list', []], ['an empty object', {}], ['nothing', null], ['an empty string', '']])('survives %s', async (_n, body) => {
    serve(body);
    render(<BranchPos />);
    await screen.findByText('Paracetamol');
    expect(screen.getByRole('heading', { name: 'Point of Sale' })).toBeInTheDocument();
  });
  test('shows the totals when they arrive', async () => {
    serve({ totalTransactions: 3, totalRevenue: 7500 });
    render(<BranchPos />);
    await waitFor(() => expect(screen.getByText(/7,500 RWF/)).toBeInTheDocument());
  });
});
