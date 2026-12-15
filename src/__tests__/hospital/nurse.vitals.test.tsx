/**
 * Tests: src/app/hospital/nurse/vitals/page.tsx
 */

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

// ── inline mocks (jest.mock factories are hoisted; cannot reference imports) ──

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key,
  }),
}));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
  unwrapData: jest.fn((d: any) => (Array.isArray(d) ? d : (d?.data ?? []))),
}));

jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));

jest.mock('@/lib/hospital', () => ({
  useHospitalId: jest.fn(),
}));

jest.mock('lucide-react', () => {
  const icon = () => <span />;
  return { ClipboardCheck: icon, BedDouble: icon, AlertCircle: icon, FilePlus: icon };
});

// ── import mocked modules after mocks are declared ───────────────────────────
import api from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { notifySuccess, notifyError } from '@/lib/notify';
import NurseVitalsPage from '@/app/hospital/nurse/vitals/page';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;
const mockUseHospitalId = useHospitalId as jest.Mock;

// ── test data ─────────────────────────────────────────────────────────────────
const ADMISSION = { id: 'adm-1', status: 'ACTIVE', patient: { firstName: 'Jane', lastName: 'Doe' } };
const VITALS_RECORD = {
  id: 'v-1',
  recordedAt: '2025-07-15T10:00:00Z',
  nurseNotes: 'Patient stable',
  readings: [
    { name: 'temperature', value: 37.2 },
    { name: 'bloodPressure', value: '120/80' },
  ],
  nurse: { firstName: 'Alice', lastName: 'M' },
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUseHospitalId.mockReturnValue('test-hospital-id-123');
});

// ── tests ─────────────────────────────────────────────────────────────────────

const loadLive = async () => {
  mockGet
    .mockResolvedValueOnce({ data: { data: [ADMISSION] } })
    .mockResolvedValueOnce({ data: { data: [VITALS_RECORD] } });
  render(<NurseVitalsPage />);
  await screen.findByLabelText('Patient');
  await screen.findByText('Temp 37.2 - BP 120/80');
};

describe('NurseVitalsPage', () => {
  test('renders page header on mount', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    render(<NurseVitalsPage />);
    expect(screen.getByRole('heading', { name: 'Vitals' })).toBeInTheDocument();
  });

  test('shows loading skeleton before API resolves', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    const { container } = render(<NurseVitalsPage />);
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });

  test('does not call the API or show demo data when hospitalId is null', async () => {
    mockUseHospitalId.mockReturnValue(null);
    render(<NurseVitalsPage />);
    expect(await screen.findByText('No admitted patients.')).toBeInTheDocument();
    expect(mockGet).not.toHaveBeenCalled();
    expect(screen.queryByText(/mock/i)).toBeNull();
  });

  test('loads live vitals data — calls admissions then vitals endpoint and renders the reading', async () => {
    await loadLive();
    expect(mockGet).toHaveBeenCalledTimes(2);
    expect(mockGet).toHaveBeenNthCalledWith(1, '/inpatient/admissions?hospitalId=test-hospital-id-123');
    expect(mockGet).toHaveBeenNthCalledWith(2, '/inpatient/admissions/adm-1/vitals', expect.anything());
    expect(screen.getByText('Alice M')).toBeInTheDocument();
    expect(screen.getByText('Recording for').parentElement!.textContent).toContain('Jane Doe');
    expect(screen.getByText('Readings on file').parentElement!.textContent).toContain('1');
  });

  test('shows an honest error with retry on API error, no mock fallback', async () => {
    mockGet.mockRejectedValue(new Error('Network Error'));
    render(<NurseVitalsPage />);
    expect(await screen.findByText('The ward did not load.')).toBeInTheDocument();
    expect(screen.queryByText(/mock/i)).toBeNull();
    mockGet
      .mockResolvedValueOnce({ data: { data: [ADMISSION] } })
      .mockResolvedValueOnce({ data: { data: [] } });
    fireEvent.click(screen.getByText('Try again'));
    expect(await screen.findByLabelText('Patient')).toBeInTheDocument();
  });

  test('shows no-admissions empty state when API returns empty admissions', async () => {
    mockGet.mockResolvedValueOnce({ data: { data: [] } });
    render(<NurseVitalsPage />);
    expect(await screen.findByText('No admitted patients.')).toBeInTheDocument();
    expect(screen.getByText('Recording for').parentElement!.textContent).toContain('No one selected');
    expect(screen.getByText('Readings on file').parentElement!.textContent).toContain('Not recorded');
  });

  test('shows empty readings table when the patient has no vitals yet', async () => {
    mockGet
      .mockResolvedValueOnce({ data: { data: [ADMISSION] } })
      .mockResolvedValueOnce({ data: { data: [] } });
    render(<NurseVitalsPage />);
    expect(await screen.findByText('No vitals recorded yet for this patient.')).toBeInTheDocument();
  });

  test('saving with no readings toasts an error and does not POST', async () => {
    await loadLive();
    fireEvent.click(screen.getByText('Save vitals'));
    expect(notifyError).toHaveBeenCalledWith(null, 'Enter at least one reading before saving.');
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('saving POSTs the entered readings and toasts success', async () => {
    await loadLive();
    mockPost.mockResolvedValue({ data: {} });
    mockGet.mockResolvedValue({ data: { data: [VITALS_RECORD] } });
    fireEvent.change(screen.getByLabelText(/Temperature/), { target: { value: ' 38.1 ' } });
    fireEvent.change(screen.getByLabelText(/Blood pressure/), { target: { value: '110/70' } });
    fireEvent.change(screen.getByLabelText('Nursing notes'), { target: { value: 'Resting' } });
    expect(screen.getByText('2 of 6 readings entered')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Save vitals'));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/inpatient/admissions/adm-1/vitals', {
      readings: [
        { name: 'Temperature', value: '38.1', unit: 'C' },
        { name: 'Blood Pressure', value: '110/70', unit: 'mmHg' },
      ],
      checklist: {
        temperatureChecked: true, bloodPressureChecked: true, heartRateChecked: false,
        oxygenSaturationChecked: false, respiratoryRateChecked: false, weightChecked: false,
      },
      nurseNotes: 'Resting',
    }));
    await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith('Vitals saved for Jane Doe'));
    await waitFor(() => expect(screen.getByLabelText(/Temperature/)).toHaveValue(''));
  });

  test('a failed save toasts an error and keeps the entered values', async () => {
    await loadLive();
    mockPost.mockRejectedValue(new Error('fail'));
    fireEvent.change(screen.getByLabelText(/Heart rate/), { target: { value: '80' } });
    fireEvent.click(screen.getByText('Save vitals'));
    await waitFor(() => expect(notifyError).toHaveBeenCalledWith(expect.any(Error), 'Failed to save vitals'));
    expect(notifySuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Heart rate/)).toHaveValue('80');
  });
});
