import React from 'react';
import { render, screen } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key }),
}));

import AdminInventoryPage from '@/app/hospital/admin/inventory/page';

describe('AdminInventoryPage', () => {
  test('renders without crashing', () => {
    expect(() => render(<AdminInventoryPage />)).not.toThrow();
  });

  test('renders the Inventory page header', () => {
    render(<AdminInventoryPage />);
    expect(screen.getByRole('heading', { name: 'Inventory' })).toBeInTheDocument();
  });

  test('facts show "Not recorded" instead of fabricated stock numbers', () => {
    render(<AdminInventoryPage />);
    for (const label of ['Items tracked', 'Low stock', 'Expiring']) {
      expect(screen.getByText(label).parentElement!.textContent).toContain('Not recorded');
    }
  });

  test('shows the honest empty state and no demo table', () => {
    const { container } = render(<AdminInventoryPage />);
    expect(screen.getByText('No hospital stock is recorded yet.')).toBeInTheDocument();
    expect(screen.getByText(/not connected to a data source/i)).toBeInTheDocument();
    expect(container.querySelector('table')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
