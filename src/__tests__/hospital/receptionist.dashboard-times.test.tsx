/**
 * Tests: src/app/hospital/receptionist/dashboard/page.tsx
 * All GET endpoints are missing from the backend (Gaps Rec-1 through Rec-6).
 * The page should render gracefully with hardcoded fallback values.
 */

import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key,
  }),
}));

jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    user: { hospitalId: 'test-hospital-id-123', id: 'user-1', firstName: 'Reception' },
    logout: jest.fn(),
  }),
}));

jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn() };
  return {
    __esModule: true,
    default: apiObj,
    api: apiObj,
    unwrapData: jest.fn((d: any) => (Array.isArray(d) ? d : d?.data ?? [])),
  };
});

jest.mock('recharts', () => ({
  LineChart: ({ children }: any) => <div>{children}</div>,
  BarChart: ({ children }: any) => <div>{children}</div>,
  Line: () => null, Bar: () => null, Cell: () => null,
  XAxis: () => null, YAxis: () => null, CartesianGrid: () => null,
  Tooltip: () => null,
  ResponsiveContainer: ({ children }: any) => <div>{children}</div>,
}));

jest.mock('lucide-react', () => {
  const icon = () => <span />;
  return { Users: icon, Clock: icon, CheckCircle: icon, AlertTriangle: icon, Calendar: icon, Search: icon, Bell: icon, LogOut: icon, ChevronRight: icon, MoreVertical: icon, Activity: icon, UserCheck: icon, Home: icon, FileText: icon, Settings: icon, Menu: icon, X: icon };
});

import ReceptionistDashboardPage from '@/app/hospital/receptionist/dashboard/page';
import { api } from '@/lib/api';
import { formatKigaliTime } from '@/lib/time';

/** Rows after the TRUE_UTC switch: scheduledAt is the REAL instant; startsAt says so. */
describe('Receptionist dashboard times (TRUE_UTC rows)', () => {
  test('shows the Kigali clock of startsAt, not the stored date minus 2 h', async () => {
    const now = new Date();
    const iso = now.toISOString();
    (api.get as jest.Mock).mockImplementation((url: string) =>
      url.endsWith('/receptionist/appointments')
        ? Promise.resolve({ data: [{ id: 'a1', patientName: 'Test Patient', doctorName: 'Dr Test', scheduledAt: iso, startsAt: iso, status: 'SCHEDULED', reason: 'Check' }] })
        : Promise.resolve({ data: {} }),
    );
    render(<ReceptionistDashboardPage />);
    const shown = formatKigaliTime(now);
    const wrong = formatKigaliTime(new Date(now.getTime() - 2 * 3_600_000));
    await waitFor(() => expect(screen.getAllByText(shown).length).toBeGreaterThan(0));
    expect(screen.queryAllByText(wrong)).toHaveLength(shown === wrong ? 1 : 0);
  });
});
