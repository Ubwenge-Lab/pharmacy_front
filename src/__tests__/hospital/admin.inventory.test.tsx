import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key }),
}));
jest.mock('@/lib/hospital', () => ({ useHospitalId: () => 'h1' }));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), patch: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj, unwrapData: jest.fn((d: any) => Array.isArray(d) ? d : (d?.data ?? [])) };
});

import api from '@/lib/api';
import AdminInventoryPage from '@/app/hospital/admin/inventory/page';

const mockGet = api.get as jest.Mock;
const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();

function row(drugId: string, brand: string, quantity: number, reorderLevel: number, expiryDate: string) {
  return {
    hospitalId: 'h1', drugId, quantity, unitPrice: '1200.00', expiryDate, reorderLevel,
    lastUpdated: '2026-12-10T09:00:00.000Z',
    drug: { brandName: brand, genericName: brand, dosageStrength: '500mg', dosageForm: 'Tablet' },
  };
}

beforeEach(() => jest.clearAllMocks());

describe('AdminInventoryPage', () => {
  test('renders without crashing and shows the Inventory header', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    render(<AdminInventoryPage />);
    expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument();
  });

  test('reads the hospital drug stock and derives the facts from it', async () => {
    mockGet.mockResolvedValue({
      data: [
        row('d1', 'Amoxyl', 40, 10, inDays(120)),
        row('d2', 'Zithro', 6, 10, inDays(90)),
        row('d3', 'Paracetamol', 0, 5, inDays(5)),
      ],
    });
    render(<AdminInventoryPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith('/hospitals/h1/drug-stock'));
    await waitFor(() => expect(screen.getByText('Zithro')).toBeInTheDocument());
    expect(screen.getByText('Items tracked').parentElement!.textContent).toContain('3');
    expect(screen.getByText('Units on hand').parentElement!.textContent).toContain('46');
    expect(screen.getByText('Low or out of stock').parentElement!.textContent).toContain('2');
    expect(screen.getByText('Expiring within 30 days').parentElement!.textContent).toContain('1');
    expect(screen.getByText('End of stock items - 3 of 3')).toBeInTheDocument();
  });

  test('an empty stock list shows the honest empty state instead of demo rows', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<AdminInventoryPage />);
    await waitFor(() => expect(screen.getByText('No hospital stock is recorded yet.')).toBeInTheDocument());
    expect(screen.getByText(/has no drug stock rows yet/i)).toBeInTheDocument();
    expect(screen.queryByText('Amoxyl')).toBeNull();
  });

  test('a failed load shows an error with a retry, not fake data', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));
    render(<AdminInventoryPage />);
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('did not load'));
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
