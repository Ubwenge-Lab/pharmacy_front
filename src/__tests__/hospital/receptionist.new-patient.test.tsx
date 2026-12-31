import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => (typeof v === 'string' ? v : key) }),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() } }));
jest.mock('@/lib/hospital', () => ({ useHospitalId: jest.fn().mockReturnValue('h1') }));
jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});

import api from '@/lib/api';
import { notifyError } from '@/lib/notify';
import PatientRegistrationPage from '@/app/hospital/receptionist/patient-registration/page';

const mockPost = api.post as jest.Mock;

beforeEach(() => jest.clearAllMocks());

function openForm() {
  render(<PatientRegistrationPage />);
  fireEvent.click(screen.getByRole('button', { name: '+ New patient' }));
}

function fillRequired() {
  fireEvent.change(screen.getByLabelText('First name'), { target: { value: ' Aline ' } });
  fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Uwase' } });
  fireEvent.change(screen.getByLabelText('Phone'), { target: { value: '+250****3456' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'aline@example.com' } });
}

describe('Reception patient registration — new patient', () => {
  test('the page offers a way to create a patient with no record', () => {
    render(<PatientRegistrationPage />);
    expect(screen.getByRole('button', { name: '+ New patient' })).toBeInTheDocument();
  });

  test('refuses a form without the required details and does not call the API', async () => {
    openForm();
    fireEvent.click(screen.getByRole('button', { name: 'Create patient' }));
    expect(await screen.findByText('First name is required')).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('creates the patient and shows the record number, email and temporary password once', async () => {
    mockPost.mockResolvedValue({ data: { mrn: 'MRN-9', email: 'aline@example.com', temporaryPassword: 'TempPass1234' } });
    openForm();
    fillRequired();
    fireEvent.change(screen.getByLabelText('Gender'), { target: { value: 'FEMALE' } });
    fireEvent.change(screen.getByLabelText('Insurance provider'), { target: { value: 'RSSB' } });
    fireEvent.change(screen.getByLabelText('Insurance coverage (%)'), { target: { value: '80' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create patient' }));

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/hospitals/h1/patients', {
        firstName: 'Aline',
        lastName: 'Uwase',
        phone: '+250****3456',
        email: 'aline@example.com',
        gender: 'FEMALE',
        insuranceProvider: 'RSSB',
        insuranceCoverage: 80,
      }),
    );
    expect((await screen.findAllByText('MRN-9')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('TempPass1234')).toBeInTheDocument();
    expect(screen.getByText('Patient created')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('TempPass1234')).not.toBeInTheDocument();
  });

  test('shows the server message when the patient cannot be created (e.g. duplicate email)', async () => {
    mockPost.mockRejectedValue(new Error('This email already belongs to an account.'));
    openForm();
    fillRequired();
    fireEvent.click(screen.getByRole('button', { name: 'Create patient' }));
    await waitFor(() => expect(notifyError).toHaveBeenCalled());
    expect(screen.getByRole('button', { name: 'Create patient' })).toBeInTheDocument();
  });
});
