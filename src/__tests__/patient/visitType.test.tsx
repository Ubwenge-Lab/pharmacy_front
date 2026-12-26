import React from 'react';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { buildPatientBookingPayload, splitAppointments } from '@/lib/patientAppointments';
import { joinWindow } from '@/lib/telemedicine';

const mockGet = jest.fn();
const mockPost = jest.fn();
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a), patch: jest.fn() },
}));
jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));
jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const look = (k: string): string | undefined => k.split('.').reduce((o: any, p) => (o == null ? o : o[p]), en as any);
  return {
    useTranslation: () => ({
      t: (k: string, o?: any) => {
        const base = look(k) ?? (typeof o === 'string' ? o : o?.defaultValue) ?? k;
        return String(base).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => String(o?.[n] ?? ''));
      },
      i18n: { language: 'en' },
    }),
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...r }: any) => <a href={href} {...r}>{children}</a> }));

import BookAppointmentDrawer from '@/components/patient/BookAppointmentDrawer';
import PatientAppointmentsPage from '@/app/patient/appointments/page';

describe('payload and windows', () => {
  const base = { doctorId: 'd', date: '2030-01-14', slot: '09:30', reason: ' BP ' };
  it('defaults to IN_PERSON and sends ONLINE when chosen', () => {
    expect(buildPatientBookingPayload(base).type).toBe('IN_PERSON');
    expect(buildPatientBookingPayload({ ...base, type: 'ONLINE' })).toEqual({
      doctorId: 'd', date: '2030-01-14T09:30:00.000Z', reason: 'BP', type: 'ONLINE',
    });
  });
  it('uses the server window when valid, the 15/90 default when absent or broken', () => {
    const date = '2026-12-28T11:00:00.000Z'; // stored Kigali wall clock 11:00 = real 09:00Z
    expect(joinWindow({ date }, { opensAt: '2026-12-28T08:30:00.000Z', closesAt: '2026-12-28T11:00:00.000Z' })).toEqual({
      opensAt: '2026-12-28T08:30:00.000Z', closesAt: '2026-12-28T11:00:00.000Z',
    });
    const dflt = { opensAt: '2026-12-28T08:45:00.000Z', closesAt: '2026-12-28T10:30:00.000Z' };
    expect(joinWindow({ date })).toEqual(dflt);
    expect(joinWindow({ date: '2030-01-01T00:00:00.000Z', startsAt: '2026-12-28T09:00:00.000Z' })).toEqual(dflt);
    expect(joinWindow({ date }, null)).toEqual(dflt);
    expect(joinWindow({ date }, { opensAt: 'nope', closesAt: 'x' })).toEqual(dflt);
    expect(joinWindow({ date }, { opensAt: '2026-12-28T11:00:00.000Z', closesAt: '2026-12-28T08:30:00.000Z' })).toEqual(dflt);
  });
  it('an online visit stays upcoming until the server closesAt', () => {
    const item = { id: 'o', date: '2026-12-28T09:00:00.000Z', status: 'SCHEDULED', type: 'ONLINE', telemedicine: { opensAt: '2026-12-28T08:00:00.000Z', closesAt: '2026-12-28T12:00:00.000Z' } };
    expect(splitAppointments([item], new Date('2026-12-28T11:00:00.000Z')).upcoming).toHaveLength(1);
    expect(splitAppointments([{ ...item, telemedicine: undefined }], new Date('2026-12-28T11:00:00.000Z')).upcoming).toHaveLength(0);
  });
});

describe('BookAppointmentDrawer visit type', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockImplementation((url: string) => {
      if (url === '/hospitals') return Promise.resolve({ data: [{ id: 'h1', name: 'CHUK' }] });
      if (url === '/hospitals/h1/doctors') return Promise.resolve({ data: [{ id: 'd1', firstName: 'Jane', lastName: 'Doe', specialization: 'GP' }] });
      if (url === '/hospitals/h1/consultation-fee') return Promise.resolve({ data: { consultationFee: 5000 } });
      if (url === '/doctors/d1/slots') return Promise.resolve({ data: { slots: ['23:30'] } });
      return Promise.resolve({ data: [] });
    });
    mockPost.mockResolvedValue({ data: {} });
  });

  async function fill() {
    await waitFor(() => expect(screen.getByRole('option', { name: 'CHUK' })).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Hospital'), { target: { value: 'h1' } });
    await waitFor(() => expect(screen.getByRole('option', { name: /Dr\. Jane Doe/ })).toBeTruthy());
    fireEvent.change(screen.getByLabelText('Doctor'), { target: { value: 'd1' } });
    fireEvent.click(screen.getAllByRole('button', { pressed: false }).find((b) => b.getAttribute('aria-pressed') !== null && !/:/.test(b.textContent ?? '') && /\d/.test(b.textContent ?? ''))!);
    fireEvent.click(await screen.findByRole('button', { name: '23:30' }));
    fireEvent.change(screen.getByLabelText('Reason for the visit'), { target: { value: 'Follow-up' } });
  }

  it('defaults to In person and books IN_PERSON', async () => {
    render(<BookAppointmentDrawer open onClose={jest.fn()} onBooked={jest.fn()} />);
    expect(screen.getByRole('radio', { name: /In person/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Video visit/ })).not.toBeChecked();
    await fill();
    fireEvent.click(screen.getByRole('button', { name: 'Book appointment' }));
    await screen.findByText('You are booked in');
    expect(mockPost).toHaveBeenCalledWith('/appointments/book', expect.objectContaining({ type: 'IN_PERSON' }));
    expect(screen.getByText(/paid in cash at the hospital/)).toBeTruthy();
    expect(screen.queryByText(/You will join from Appointments/)).toBeNull();
  });

  it('books ONLINE, shows it in the summary and the join hint on success', async () => {
    render(<BookAppointmentDrawer open onClose={jest.fn()} onBooked={jest.fn()} />);
    fireEvent.click(screen.getByRole('radio', { name: /Video visit/ }));
    await fill();
    const summary = screen.getByText('Your visit').parentElement as HTMLElement;
    expect(within(summary).getByText('Video visit')).toBeTruthy();
    expect(summary.textContent).toContain('23:30 (Kigali time)');
    expect(screen.getByText(/Open times \(30 min\)/).textContent).toContain('Kigali time');
    fireEvent.click(screen.getByRole('button', { name: 'Book appointment' }));
    await screen.findByText('You are booked in');
    expect(screen.getByText(/23:30 \(Kigali time\)$/)).toBeTruthy();
    expect(mockPost).toHaveBeenCalledWith('/appointments/book', expect.objectContaining({ type: 'ONLINE' }));
    expect(screen.getByText('You will join from Appointments when the room opens, about 15 minutes before.')).toBeTruthy();
    expect(screen.queryByText(/paid in cash at the hospital/)).toBeNull();
  });
});

describe('appointment cards', () => {
  const future = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
  it('shows a Video visit badge only on ONLINE visits', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'a', date: future(48), status: 'SCHEDULED', type: 'ONLINE', doctor: { firstName: 'Jane', lastName: 'Doe' }, hospital: { name: 'CHUK' } },
        { id: 'b', date: future(72), status: 'SCHEDULED', type: 'IN_PERSON', doctor: { firstName: 'Sam', lastName: 'Roe' }, hospital: { name: 'KFH' } },
      ],
    });
    render(<PatientAppointmentsPage />);
    await screen.findByText('Dr. Jane Doe');
    expect(screen.getAllByText('Video visit')).toHaveLength(1);
    const card = screen.getByText('Dr. Jane Doe').closest('li') as HTMLElement;
    expect(within(card).getByText('Video visit')).toBeTruthy();
  });
});

import JoinVideoButton from '@/components/patient/JoinVideoButton';
describe('JoinVideoButton window source', () => {
  afterEach(() => jest.useRealTimers());
  const date = '2026-12-28T11:00:00.000Z'; // Kigali wall clock 11:00 = real 09:00Z
  it('opens by the server window (earlier than the default)', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-12-28T08:20:00.000Z'));
    const { unmount } = render(<JoinVideoButton appointmentId="a" date={date} telemedicine={{ opensAt: '2026-12-28T08:10:00.000Z', closesAt: '2026-12-28T10:00:00.000Z' }} />);
    expect(screen.getByRole('link', { name: 'Join video visit' })).toBeTruthy();
    unmount();
    render(<JoinVideoButton appointmentId="a" date={date} />);
    expect(screen.getByRole('button', { name: 'Join video visit' })).toBeDisabled();
  });
});
