import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string, v?: string | Record<string, unknown>) => typeof v === 'string' ? v : key }),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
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
});
