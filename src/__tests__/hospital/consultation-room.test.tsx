import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useParams: () => ({ id: 'appt-abc' }),
}));

let mockRole = 'DOCTOR';
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-123', role: mockRole } }),
}));

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock('lucide-react', () => {
  const i = () => <span />;
  return { ArrowLeft: i, CheckCircle2: i, Loader2: i, ShieldAlert: i, VideoOff: i };
});

import api from '@/lib/api';
import toast from 'react-hot-toast';
import ConsultationRoomPage from '@/app/hospital/consultation/[id]/page';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;

const ROOM_CONFIG = {
  appointmentId: 'appt-abc',
  roomName: 'room-xyz',
  domain: 'meet.jit.si',
  jitsiUrl: 'https://meet.jit.si/room-xyz',
  appointmentType: 'IN_PERSON',
  patientName: 'John Doe',
  doctorName: 'Dr. Smith',
  reason: 'Annual checkup',
  triageVitals: { bloodPressure: '120/80', temperature: 37.1, heartRate: 78, oxygenSaturation: 98, weight: 65, nurseNotes: 'Patient is stable' },
};

const renderPage = async () => {
  await act(async () => {
    render(<ConsultationRoomPage params={{ id: 'appt-abc' }} />);
  });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = 'DOCTOR';
  mockPost.mockResolvedValue({ data: {} });
});

describe('ConsultationRoomPage', () => {
  test('renders loading state on initial mount', async () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    await renderPage();
    expect(screen.getByText(/Opening the consultation room/i)).toBeInTheDocument();
  });

  test('calls GET telemedicine-room endpoint on mount', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderPage();
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith('/appointments/appt-abc/telemedicine-room'));
  });

  test('shows an error state with a way back when the room cannot be opened', async () => {
    mockGet.mockRejectedValue({ response: { status: 403, data: { message: 'Forbidden' } }, message: 'Forbidden' });
    await renderPage();
    expect(await screen.findByText(/could not be opened/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back to appointments/i })).toBeInTheDocument();
  });

  test('renders the consultation file (patient, reason, vitals) when config loads', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderPage();
    expect(await screen.findByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Annual checkup')).toBeInTheDocument();
    expect(screen.getByText('120/80 mmHg')).toBeInTheDocument();
  });

  test('has no test simulator panel in the production page', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderPage();
    await screen.findByText('John Doe');
    expect(document.body.textContent).not.toMatch(/simulator|bypassed auth|simulate join/i);
  });

  test('a doctor sees Complete consultation; a patient does not', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderPage();
    expect(await screen.findByRole('button', { name: 'Complete consultation' })).toBeInTheDocument();
  });

  test('a patient in the room has no completion form', async () => {
    mockRole = 'PATIENT';
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderPage();
    await screen.findByText('John Doe');
    expect(screen.queryByRole('button', { name: 'Complete consultation' })).not.toBeInTheDocument();
  });

  test('requires a diagnosis before anything is sent', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Complete consultation' }));
    expect(await screen.findByText(/Enter the diagnosis/i)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalledWith(expect.stringContaining('/consult'), expect.anything());
  });

  test('confirms, posts the DTO fields, and shows the invoice and claim summary', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    mockPost.mockImplementation((url: string) =>
      url.endsWith('/consult')
        ? Promise.resolve({
            data: {
              message: 'Consultation completed and invoice generated.',
              invoice: { id: '1eaf4338-e1ec-4bff-a11f-9421214c5401', totalAmount: '13000', insuranceCovered: true },
              billing: { totalAmount: 13000, insuranceCoverage: { percentage: 80, amount: 10400 }, patientOwes: 2600 },
            },
          })
        : Promise.resolve({ data: {} }),
    );
    await renderPage();

    fireEvent.change(await screen.findByLabelText(/Diagnosis/), { target: { value: 'Acute pharyngitis' } });
    fireEvent.change(screen.getByLabelText(/Findings and recommendations/), { target: { value: 'Rest and fluids' } });
    fireEvent.change(screen.getByLabelText(/Notes/), { target: { value: 'Review in 3 days' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: /Complete and invoice/ }));

    await waitFor(() =>
      expect(mockPost).toHaveBeenCalledWith('/appointments/appt-abc/consult', {
        diagnosisSummary: 'Acute pharyngitis',
        doctorRecommendations: 'Rest and fluids',
        notes: 'Review in 3 days',
      }),
    );
    expect(await screen.findByText('Consultation completed')).toBeInTheDocument();
    expect(screen.getByText('#1EAF4338')).toBeInTheDocument();
    expect(screen.getByText(/insurance claim for 10,400 RWF/i)).toBeInTheDocument();
    expect(toast.success).toHaveBeenCalled();
  });

  test('shows the server message when completion is refused', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    mockPost.mockRejectedValue({ response: { status: 400, data: { message: 'Appointment is already completed' } }, message: 'Request failed' });
    await renderPage();
    fireEvent.change(await screen.findByLabelText(/Diagnosis/), { target: { value: 'Malaria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: /Complete and invoice/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.queryByText('Consultation completed')).not.toBeInTheDocument();
  });
});
