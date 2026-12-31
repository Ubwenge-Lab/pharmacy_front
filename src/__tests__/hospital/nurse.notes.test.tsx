/**
 * Tests: src/app/hospital/nurse/notes/page.tsx and the shared hospital hooks.
 * An empty or failed API response must render an honest empty/error state and
 * never invented patients, notes or identities.
 */

import React from 'react';
import { render, screen, waitFor, renderHook } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
  unwrapData: jest.fn((d: any) => (Array.isArray(d) ? d : (d?.data ?? []))),
}));

jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));

jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));

import api from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import {
  useHospitalId,
  useHospitalAdmissions,
  useHospitalAdminUser,
  useHospitalDoctorUser,
  useHospitalNurseUser,
  useHospitalReceptionistUser,
} from '@/lib/hospital';
import NursingNotesPage from '@/app/hospital/nurse/notes/page';

const mockGet = api.get as jest.Mock;
const mockUseAuth = useAuth as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  mockUseAuth.mockReturnValue({ user: { role: 'NURSE', email: 'n@x.org', hospitalId: 'h1' } });
});

describe('nursing notes page', () => {
  it('shows the empty state and no rows when the API returns nothing', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<NursingNotesPage />);
    expect(await screen.findByText('No nursing notes for this date.')).toBeInTheDocument();
    expect(screen.queryAllByRole('row').filter((r) => r.querySelector('td:not([colspan])'))).toHaveLength(0);
    expect(screen.queryByText('Stable')).not.toBeInTheDocument();
  });

  it('shows an error state with retry, not rows, when the notes request fails', async () => {
    mockGet.mockImplementation((url: string) =>
      url.includes('nurse/notes') ? Promise.reject(new Error('boom')) : Promise.resolve({ data: [] }),
    );
    render(<NursingNotesPage />);
    expect(await screen.findByText('Nursing notes did not load.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('renders real notes from the API', async () => {
    mockGet.mockImplementation((url: string) =>
      url.includes('nurse/notes')
        ? Promise.resolve({ data: [{ id: 'n1', patientName: 'Real Patient', observationNotes: 'Resting', date: '2026-01-01', time: '09:00' }] })
        : Promise.resolve({ data: [] }),
    );
    render(<NursingNotesPage />);
    expect(await screen.findByText('Real Patient')).toBeInTheDocument();
  });
});

describe('useHospitalAdmissions', () => {
  it('returns an empty list for an empty response', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const { result } = renderHook(() => useHospitalAdmissions('h1'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.patients).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('returns an empty list and an error when the request fails', async () => {
    mockGet.mockRejectedValue(new Error('down'));
    const { result } = renderHook(() => useHospitalAdmissions('h1'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.patients).toEqual([]);
    expect(result.current.error).toBeTruthy();
  });

  it('does not invent a condition when none is recorded', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'a1', patient: { id: 'p1', firstName: 'A', lastName: 'B' }, status: 'ACTIVE' }] });
    const { result } = renderHook(() => useHospitalAdmissions('h1'));
    await waitFor(() => expect(result.current.patients).toHaveLength(1));
    expect(result.current.patients[0].condition).toBe('Not recorded');
  });
});

describe('staff identity hooks', () => {
  it('never substitute a placeholder person when logged out', () => {
    mockUseAuth.mockReturnValue({ user: null });
    for (const hook of [useHospitalAdminUser, useHospitalDoctorUser, useHospitalNurseUser, useHospitalReceptionistUser]) {
      const { result } = renderHook(() => hook());
      expect(result.current.userName).toBe('');
      expect(result.current.hospitalName).toBe('');
    }
  });

  it('useHospitalId is undefined without a session or dev id', () => {
    mockUseAuth.mockReturnValue({ user: null });
    delete process.env.NEXT_PUBLIC_DEV_HOSPITAL_ID;
    const { result } = renderHook(() => useHospitalId());
    expect(result.current).toBeUndefined();
  });
});
