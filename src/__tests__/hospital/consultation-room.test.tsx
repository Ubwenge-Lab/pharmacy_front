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

// Real English strings, so the tests read what a person reads.
jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const look = (k: string): string | undefined => k.split('.').reduce((o: any, p) => (o == null ? o : o[p]), en as any);
  return {
    useTranslation: () => ({
      t: (k: string, o?: Record<string, string>) => String(look(k) ?? k).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => o?.[n] ?? ''),
      i18n: { language: 'en' },
    }),
  };
});

jest.mock('react-hot-toast', () => ({ __esModule: true, default: { success: jest.fn(), error: jest.fn() } }));

jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock('lucide-react', () => {
  const i = () => <span />;
  return { ArrowLeft: i, CheckCircle2: i, Loader2: i, ShieldAlert: i, VideoOff: i, Mic: i, Clock: i };
});

import api from '@/lib/api';
import toast from 'react-hot-toast';
import ConsultationRoomPage from '@/app/hospital/consultation/[id]/page';
import PatientRoomPage from '@/app/patient/consultation/[id]/page';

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
    const Page = mockRole === 'PATIENT' ? PatientRoomPage : ConsultationRoomPage;
    render(<Page params={{ id: 'appt-abc' }} />);
  });
};

// The room opens behind a device check; most tests want to be inside it.
const renderRoom = async () => {
  await renderPage();
  fireEvent.click(await screen.findByRole('button', { name: 'Join the consultation' }));
};

beforeEach(() => {
  document.querySelectorAll('script[src*="external_api"]').forEach((el) => el.remove());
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
    expect(await screen.findByText(/cannot join this visit/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to appointments/i })).toHaveAttribute('href', '/hospital/doctor/appointments');
  });

  test('renders the consultation file (patient, reason, vitals) when config loads', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderRoom();
    expect(await screen.findByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Annual checkup')).toBeInTheDocument();
    expect(screen.getByText('120/80 mmHg')).toBeInTheDocument();
  });

  test('has no test simulator panel in the production page', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderRoom();
    await screen.findByText('John Doe');
    expect(document.body.textContent).not.toMatch(/simulator|bypassed auth|simulate join/i);
  });

  test('a doctor sees Complete consultation; a patient does not', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderRoom();
    expect(await screen.findByRole('button', { name: 'Complete consultation' })).toBeInTheDocument();
  });

  test('a patient in the room has no completion form', async () => {
    mockRole = 'PATIENT';
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderRoom();
    await screen.findByText('Dr. Smith');
    expect(screen.queryByRole('button', { name: 'Complete consultation' })).not.toBeInTheDocument();
    expect(screen.queryByText('Annual checkup')).not.toBeInTheDocument();
  });

  test('requires a diagnosis before anything is sent', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderRoom();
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
    await renderRoom();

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
    await renderRoom();
    fireEvent.change(await screen.findByLabelText(/Diagnosis/), { target: { value: 'Malaria' } });
    fireEvent.click(screen.getByRole('button', { name: 'Complete consultation' }));
    fireEvent.click(await screen.findByRole('button', { name: /Complete and invoice/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.queryByText('Consultation completed')).not.toBeInTheDocument();
  });

  test('shows the device check first and does not load the video service until the person joins', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    await renderPage();
    expect(await screen.findByRole('button', { name: 'Join the consultation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Test camera and microphone' })).toBeInTheDocument();
    expect(screen.getByText('John Doe with Dr. Smith')).toBeInTheDocument();
    expect(document.querySelector('script[src*="external_api"]')).toBeNull();
    expect(screen.queryByText('Complete consultation')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Join the consultation' }));
    expect(await screen.findByRole('button', { name: 'Complete consultation' })).toBeInTheDocument();
    expect(document.querySelector('script[src*="external_api"]')).not.toBeNull();
  });

  test('a blocked camera is explained in plain words and joining stays possible', async () => {
    mockGet.mockResolvedValue({ data: ROOM_CONFIG });
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: jest.fn().mockRejectedValue({ name: 'NotAllowedError' }) } });
    await renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Test camera and microphone' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/blocked/i);
    expect(screen.getByRole('button', { name: 'Join the consultation' })).toBeEnabled();
  });
});
