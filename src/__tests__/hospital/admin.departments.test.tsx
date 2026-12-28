import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: jest.requireActual('../helpers/i18nMock').translate, i18n: { language: 'en' } }),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
jest.mock('@/lib/hospital', () => ({ useHospitalId: jest.fn().mockReturnValue('h1') }));
jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));
jest.mock('lucide-react', () => {
  const i = () => <span />;
  return { Stethoscope: i, Microscope: i, HeartHandshake: i, Briefcase: i, Building2: i, Users: i, Activity: i, FlaskConical: i, Clock: i, HeartPulse: i, Truck: i, DollarSign: i, GitFork: i, Search: i };
});

import api from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import AdminDepartmentsPage from '@/app/hospital/admin/departments/page';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;
const mockDelete = (api as unknown as { delete: jest.Mock }).delete;

const httpError = (status: number) => Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { message: 'server text' } } });

const makeDoc = (id: string, spec: string) => ({
  id, specialization: spec, isAvailable: true,
  user: { email: 'dr.smith@test.com', hospitalStaff: { firstName: 'Dr', lastName: 'Smith', phone: '+250****0000' } },
});
const makeDept = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  id, name, doctorCount: 0, nurseCount: 0, status: 'INACTIVE', head: null, ...over,
});

function serve(doctors: any[] = [], departments: any[] = []) {
  mockGet.mockImplementation((url: string) =>
    Promise.resolve({ data: url.includes('/departments') ? departments : doctors }),
  );
}

beforeEach(() => { jest.clearAllMocks(); (useHospitalId as jest.Mock).mockReturnValue('h1'); });

describe('AdminDepartmentsPage', () => {
  test('renders without crashing in loading state', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    expect(() => render(<AdminDepartmentsPage />)).not.toThrow();
  });

  test('shows loading indicator while fetching', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    const { container } = render(<AdminDepartmentsPage />);
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
    const doctorLabels = screen.getAllByText('Doctors');
    expect(doctorLabels.some((el) => (el.parentElement?.textContent ?? '').includes('-'))).toBe(true);
  });

  test('asks for the doctors and the departments of the hospital on mount', async () => {
    serve();
    render(<AdminDepartmentsPage />);
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith('/hospitals/h1/doctors'));
    expect(mockGet).toHaveBeenCalledWith('/hospitals/h1/departments');
  });

  test('lists departments from the server, including an added one with no doctors yet', async () => {
    serve([makeDoc('d1', 'Cardiology')], [
      makeDept('dep-1', 'Dermatology'),
      makeDept('dep-2', 'Cardiology', { doctorCount: 1, status: 'ACTIVE', head: 'Dr Smith' }),
    ]);
    render(<AdminDepartmentsPage />);
    expect(await screen.findByText('Dermatology')).toBeInTheDocument();
    expect(screen.getByText('No head assigned')).toBeInTheDocument();
    expect(screen.getAllByText('Cardiology').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Head: Dr Smith')).toBeInTheDocument();
  });

  test('renders doctor rows in the employee directory after load', async () => {
    serve([makeDoc('d1', 'Cardiology'), makeDoc('d2', 'Neurology')], [makeDept('dep-1', 'Cardiology')]);
    render(<AdminDepartmentsPage />);
    await waitFor(() => expect(screen.getAllByText('Dr Smith').length).toBeGreaterThanOrEqual(1));
  });

  test('adds a department through the drawer', async () => {
    serve([], []);
    mockPost.mockResolvedValue({ data: { id: 'dep-9', name: 'Dermatology' } });
    render(<AdminDepartmentsPage />);
    await screen.findByText('No departments yet.');
    fireEvent.click(screen.getByRole('button', { name: '+ Add department' }));
    fireEvent.change(await screen.findByLabelText('Department name'), { target: { value: '  Dermatology ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save department' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/hospitals/h1/departments', { name: 'Dermatology' }));
  });

  test('shows an honest error alert with retry when the API fails', async () => {
    mockGet.mockRejectedValue(new Error('Network error'));
    render(<AdminDepartmentsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Departments did not load.');
    serve([makeDoc('d1', 'Cardiology')], []);
    fireEvent.click(screen.getByText('Try again'));
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(4));
    expect(await screen.findByText('Dr Smith')).toBeInTheDocument();
  });

  test('shows both empty states when the hospital has nothing recorded', async () => {
    serve([], []);
    render(<AdminDepartmentsPage />);
    expect(await screen.findByText('No departments yet.')).toBeInTheDocument();
    expect(screen.getByText('No doctors recorded for this hospital.')).toBeInTheDocument();
  });

  describe('removing a doctor', () => {
    const open = async () => {
      serve([makeDoc('d1', 'Cardiology')], []);
      render(<AdminDepartmentsPage />);
      fireEvent.click(await screen.findByRole('button', { name: 'Remove Dr Smith' }));
      return screen.findByRole('dialog');
    };

    test('the dialog says what will happen in plain English', async () => {
      const dialog = await open();
      expect(dialog).toHaveTextContent('Remove Dr Smith?');
      expect(dialog).toHaveTextContent('Future appointments are cancelled and the patients are told.');
      expect(dialog).toHaveTextContent('Medical records are kept.');
      expect(dialog).toHaveTextContent('The doctor can no longer sign in.');
      expect(mockDelete).not.toHaveBeenCalled();
    });

    test('keeping the doctor closes the dialog and sends nothing', async () => {
      await open();
      fireEvent.click(screen.getByRole('button', { name: 'Keep doctor' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(mockDelete).not.toHaveBeenCalled();
    });

    test('after success it shows the counts and reloads the list', async () => {
      mockDelete.mockResolvedValue({ data: { message: 'ok', cancelledAppointments: 3, patientsNotified: 3 } });
      await open();
      const before = mockGet.mock.calls.length;
      fireEvent.click(screen.getByRole('button', { name: 'Remove doctor' }));
      const status = await screen.findByRole('status');
      expect(mockDelete).toHaveBeenCalledWith('/doctors/d1');
      expect(status).toHaveTextContent('Dr Smith was removed.');
      expect(status).toHaveTextContent('3 appointments cancelled, 3 patients notified.');
      await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(before));
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    test('uses the singular for one and handles missing counts', async () => {
      mockDelete.mockResolvedValue({ data: { cancelledAppointments: 1, patientsNotified: 0 } });
      await open();
      fireEvent.click(screen.getByRole('button', { name: 'Remove doctor' }));
      expect(await screen.findByRole('status')).toHaveTextContent('1 appointment cancelled, 0 patients notified.');
    });

    test('404 means already removed: friendly note and a refreshed list', async () => {
      mockDelete.mockRejectedValue(httpError(404));
      await open();
      const before = mockGet.mock.calls.length;
      fireEvent.click(screen.getByRole('button', { name: 'Remove doctor' }));
      expect(await screen.findByRole('status')).toHaveTextContent('Dr Smith was already removed.');
      await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(before));
    });

    test('409 closes the dialog, reloads and does not claim success', async () => {
      mockDelete.mockRejectedValue(httpError(409));
      await open();
      const before = mockGet.mock.calls.length;
      fireEvent.click(screen.getByRole('button', { name: 'Remove doctor' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.queryByRole('status')).toBeNull();
      await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(before));
    });

    test('another failure keeps the dialog open so the admin can try again', async () => {
      mockDelete.mockRejectedValue(httpError(500));
      await open();
      fireEvent.click(screen.getByRole('button', { name: 'Remove doctor' }));
      await waitFor(() => expect(mockDelete).toHaveBeenCalled());
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.queryByRole('status')).toBeNull();
    });
  });
});
