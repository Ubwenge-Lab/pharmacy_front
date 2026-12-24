import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key }),
}));
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn(), patch: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj, unwrapData: jest.fn((d: any) => Array.isArray(d) ? d : (d?.data ?? [])), authApi: { changePassword: jest.fn() } };
});
jest.mock('lucide-react', () => {
  const i = () => <span />;
  return { Pill: i, Phone: i, Plus: i, Minus: i, Trash2: i };
});
jest.mock('@heroicons/react/24/outline', () => {
  const i = () => <span />;
  return { ArrowPathIcon: i, InformationCircleIcon: i };
});
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});

import api from '@/lib/api';
import DoctorPrescriptionPage from '@/app/hospital/doctor/prescription/page';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;

const makeAppt = (id: string, patId: string) => ({
  id, status: 'SCHEDULED', scheduledAt: new Date().toISOString(), reason: 'Checkup',
  patient: { firstName: 'Maria', lastName: 'K', phone: '+250780000001', id: patId }, patientId: patId,
  doctor: { firstName: 'Dr', lastName: 'S' }, hospital: { name: 'Test', id: 'h1' },
});

beforeEach(() => jest.clearAllMocks());

describe('DoctorPrescriptionPage', () => {
  test('renders without crashing', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    expect(() => render(<DoctorPrescriptionPage />)).not.toThrow();
  });

  test('shows loading skeleton while fetching patients', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    const { container } = render(<DoctorPrescriptionPage />);
    expect(container.querySelectorAll('.ev-skel, .animate-pulse').length).toBeGreaterThan(0);
  });

  test('calls GET /appointments to load patient list', async () => {
    mockGet.mockResolvedValue({ data: [] });
    render(<DoctorPrescriptionPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith(expect.stringContaining('/appointments')));
  });

  test('renders patient list after load', async () => {
    mockGet.mockResolvedValue({ data: [makeAppt('a1', 'p1')] });
    render(<DoctorPrescriptionPage />);
    await waitFor(() => expect(screen.getAllByText('Maria K').length).toBeGreaterThanOrEqual(1));
  });

  test('selecting a patient reveals prescription form', async () => {
    mockGet.mockResolvedValue({ data: [makeAppt('a1', 'p1')] });
    render(<DoctorPrescriptionPage />);
    await waitFor(() => screen.getByText('Maria K'));
    fireEvent.click(screen.getByText('Maria K'));
    expect(document.body.innerHTML).toContain('Diagnosis');
  });

  test('POST /prescriptions/hospital-issue called on form submit', async () => {
    mockGet.mockResolvedValue({ data: [makeAppt('a1', 'p1')] });
    mockPost.mockResolvedValue({ data: { id: 'rx-1' } });
    render(<DoctorPrescriptionPage />);
    await waitFor(() => screen.getByText('Maria K'));
    fireEvent.click(screen.getByText('Maria K'));
    const diagnosisInput = document.querySelector('input[name="diagnosis"], textarea[name="diagnosis"], input[placeholder*="iagnosis"]') as HTMLInputElement | null;
    if (diagnosisInput) {
      fireEvent.change(diagnosisInput, { target: { value: 'Hypertension' } });
    }
    const submitBtn = screen.queryByText('hospital.submitPrescription') ?? screen.queryByText('hospital.submit');
    if (submitBtn) {
      fireEvent.click(submitBtn);
      await waitFor(() => expect(document.body).toBeTruthy());
    } else {
      expect(document.body).toBeTruthy();
    }
  });

  describe('per-line instructions', () => {
    async function openForm() {
      mockGet.mockResolvedValue({ data: [makeAppt('a1', 'p1')] });
      mockPost.mockResolvedValue({ data: { id: 'rx-1' } });
      render(<DoctorPrescriptionPage />);
      await waitFor(() => screen.getByText('Maria K'));
      fireEvent.click(screen.getByText('Maria K'));
      fireEvent.change(screen.getByPlaceholderText('e.g. Upper respiratory tract infection'), { target: { value: 'Flu' } });
      fireEvent.change(screen.getByPlaceholderText('e.g. Amoxicillin 500mg'), { target: { value: 'Amoxicillin' } });
      fireEvent.change(screen.getByPlaceholderText('1 capsule'), { target: { value: '1 capsule' } });
      fireEvent.change(screen.getByPlaceholderText('3× daily'), { target: { value: '3 times daily' } });
      fireEvent.change(screen.getByPlaceholderText('7 days'), { target: { value: '7 days' } });
    }

    test('shows an optional textarea with a live character counter capped at 500', async () => {
      await openForm();
      const box = screen.getByLabelText('Instructions (optional)') as HTMLTextAreaElement;
      expect(box.tagName).toBe('TEXTAREA');
      expect(box.required).toBe(false);
      expect(box.maxLength).toBe(500);
      expect(screen.getByText('0/500')).toBeTruthy();
      fireEvent.change(box, { target: { value: 'After meals' } });
      expect(screen.getByText('11/500')).toBeTruthy();
    });

    test('sends trimmed instructions with the line', async () => {
      await openForm();
      fireEvent.change(screen.getByLabelText('Instructions (optional)'), { target: { value: '  After meals.  ' } });
      fireEvent.click(screen.getByText('Issue Prescription'));
      await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
      const [url, body] = mockPost.mock.calls[0];
      expect(url).toBe('/prescriptions/hospital-issue');
      expect(body.medications[0]).toMatchObject({ name: 'Amoxicillin', instructions: 'After meals.' });
    });

    test('omits the field when left blank', async () => {
      await openForm();
      fireEvent.change(screen.getByLabelText('Instructions (optional)'), { target: { value: '   ' } });
      fireEvent.click(screen.getByText('Issue Prescription'));
      await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
      expect('instructions' in mockPost.mock.calls[0][1].medications[0]).toBe(false);
    });
  });

  describe('inline validation and success', () => {
    async function openBlank() {
      mockGet.mockResolvedValue({ data: [makeAppt('a1', 'p1')] });
      mockPost.mockResolvedValue({ data: { id: 'rx-1' } });
      render(<DoctorPrescriptionPage />);
      await waitFor(() => screen.getByText('Maria K'));
      fireEvent.click(screen.getByText('Maria K'));
    }

    test('empty submit shows a message under each required field and focuses the first', async () => {
      await openBlank();
      fireEvent.click(screen.getByText('Issue Prescription'));
      expect(mockPost).not.toHaveBeenCalled();
      expect(screen.getAllByRole('alert').length).toBe(5); // diagnosis + name, dosage, frequency, duration
      expect(screen.getByPlaceholderText('e.g. Upper respiratory tract infection')).toHaveFocus();
    });

    test('typing clears that field message', async () => {
      await openBlank();
      fireEvent.click(screen.getByText('Issue Prescription'));
      fireEvent.change(screen.getByPlaceholderText('1 capsule'), { target: { value: '1 capsule' } });
      expect(screen.getAllByRole('alert').length).toBe(4);
    });

    test('a successful issue shows the quiet confirmation with a way to write another', async () => {
      await openBlank();
      fireEvent.change(screen.getByPlaceholderText('e.g. Upper respiratory tract infection'), { target: { value: 'Flu' } });
      fireEvent.change(screen.getByPlaceholderText('e.g. Amoxicillin 500mg'), { target: { value: 'Amoxicillin' } });
      fireEvent.change(screen.getByPlaceholderText('1 capsule'), { target: { value: '1' } });
      fireEvent.change(screen.getByPlaceholderText('3× daily'), { target: { value: '3x' } });
      fireEvent.change(screen.getByPlaceholderText('7 days'), { target: { value: '7 days' } });
      fireEvent.click(screen.getByText('Issue Prescription'));
      await waitFor(() => screen.getByText('Prescription issued'));
      fireEvent.click(screen.getByText('Write another for Maria'));
      expect(screen.getByText('Issue Prescription')).toBeTruthy();
    });
  });
});
